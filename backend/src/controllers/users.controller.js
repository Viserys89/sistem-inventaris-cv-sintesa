import bcrypt from 'bcryptjs';
import { z } from 'zod';
import pool from '../config/db.js';

const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100),
  username: z.string().trim().min(3, 'Username minimal 3 karakter.').max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(100),
  role: z.enum(['admin', 'pengguna']),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(100).optional(),
  role: z.enum(['admin', 'pengguna']).optional(),
  is_active: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, 'Pilih data yang ingin diubah.');

const passwordSchema = z.object({
  password: z.string().min(8, 'Password minimal 8 karakter.').max(100),
});

const publicUserSelect = `
  SELECT u.id, u.name, u.username,
         CASE WHEN r.role_name IN ('admin', 'owner') THEN 'admin' ELSE 'pengguna' END AS role,
         u.is_active, u.created_at, u.updated_at
  FROM users u
  JOIN roles r ON r.id = u.role_id
`;

export const getUsers = async (_req, res) => {
  try {
    const result = await pool.query(`${publicUserSelect} ORDER BY u.created_at DESC, u.id DESC`);
    return res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get users:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil daftar pengguna.' });
  }
};

export const createUser = async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Data akun tidak valid.' });
  }

  const data = parsed.data;
  const username = data.username.toLowerCase();
  try {
    const roleResult = await pool.query('SELECT id FROM roles WHERE role_name = $1', [data.role]);
    if (!roleResult.rowCount) {
      return res.status(500).json({ success: false, message: 'Role belum tersedia. Pastikan migrasi role sudah dijalankan.' });
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const result = await pool.query(`
      INSERT INTO users (name, username, password_hash, role_id, is_active)
      VALUES ($1, $2, $3, $4, TRUE)
      RETURNING id, name, username, role_id, is_active, created_at
    `, [data.name, username, passwordHash, roleResult.rows[0].id]);
    const createdUser = await pool.query(
      `${publicUserSelect} WHERE u.id = $1`,
      [result.rows[0].id],
    );
    return res.status(201).json({ success: true, message: 'Akun berhasil dibuat.', data: createdUser.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
    }
    console.error('Create user:', error);
    return res.status(500).json({ success: false, message: 'Gagal membuat akun.' });
  }
};

export const updateUser = async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(400).json({ success: false, message: 'ID pengguna tidak valid.' });
  }
  const parsed = updateUserSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Data akun tidak valid.' });
  }

  const changes = parsed.data;
  if (Number(req.user.id) === userId && (changes.role === 'pengguna' || changes.is_active === false)) {
    return res.status(400).json({ success: false, message: 'Admin tidak dapat menurunkan role atau menonaktifkan akunnya sendiri.' });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');

    const currentResult = await client.query(`
      SELECT u.id, u.is_active, r.role_name
      FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
    `, [userId]);
    if (!currentResult.rowCount) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    const current = currentResult.rows[0];
    const isActiveAdmin = current.is_active && ['admin', 'owner'].includes(current.role_name);
    const willRemainActiveAdmin = (changes.role ?? (isActiveAdmin ? 'admin' : 'pengguna')) === 'admin'
      && (changes.is_active ?? current.is_active);
    if (isActiveAdmin && !willRemainActiveAdmin) {
      const countResult = await client.query(`
        SELECT COUNT(*)::int AS count
        FROM users u JOIN roles r ON r.id = u.role_id
        WHERE u.is_active = TRUE AND r.role_name IN ('admin', 'owner')
      `);
      if (countResult.rows[0].count <= 1) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(409).json({ success: false, message: 'Tidak dapat menonaktifkan atau menurunkan role admin terakhir.' });
      }
    }

    let roleId = null;
    if (changes.role) {
      const roleResult = await client.query('SELECT id FROM roles WHERE role_name = $1', [changes.role]);
      if (!roleResult.rowCount) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(500).json({ success: false, message: 'Role belum tersedia. Pastikan migrasi role sudah dijalankan.' });
      }
      roleId = roleResult.rows[0].id;
    }

    await client.query(`
      UPDATE users
      SET name = COALESCE($1, name),
          role_id = COALESCE($2, role_id),
          is_active = COALESCE($3, is_active),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
    `, [changes.name ?? null, roleId, changes.is_active ?? null, userId]);
    await client.query('COMMIT');
    transactionStarted = false;

    const updatedResult = await pool.query(`${publicUserSelect} WHERE u.id = $1`, [userId]);
    return res.json({ success: true, message: 'Akun berhasil diperbarui.', data: updatedResult.rows[0] });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    console.error('Update user:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui akun.' });
  } finally {
    client.release();
  }
};

export const resetUserPassword = async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(400).json({ success: false, message: 'ID pengguna tidak valid.' });
  }
  const parsed = passwordSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Password tidak valid.' });
  }

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const result = await pool.query(`
      UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 RETURNING id
    `, [passwordHash, userId]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    return res.json({ success: true, message: 'Password berhasil direset.' });
  } catch (error) {
    console.error('Reset user password:', error);
    return res.status(500).json({ success: false, message: 'Gagal mereset password.' });
  }
};
