import pool from '../config/db.js';
import { z } from 'zod';

const categorySchema = z.object({
  category_name: z.string().trim().min(1, 'Nama kategori wajib diisi').max(100),
  description: z.string().trim().nullable().optional(),
  parent_id: z.preprocess(
    (value) => value === '' || value == null ? null : Number(value),
    z.number().int().positive().nullable(),
  ),
});

const parseCategory = (body = {}) => categorySchema.safeParse({
  ...body,
  description: body.description === '' ? null : body.description,
});

const validateParent = async (client, parentId, categoryId = null) => {
  if (parentId === null) return null;
  if (Number(parentId) === Number(categoryId)) return 'Kategori tidak boleh menjadi induknya sendiri.';

  const result = await client.query(
    'SELECT id, parent_id FROM categories WHERE id = $1',
    [parentId],
  );
  if (result.rowCount === 0) return 'Kategori induk tidak ditemukan.';
  if (result.rows[0].parent_id !== null) return 'Subkategori tidak dapat dijadikan induk kategori lain.';
  return null;
};

export const getCategories = async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.category_name, c.description, c.parent_id,
             p.category_name AS parent_name
      FROM categories c
      LEFT JOIN categories p ON p.id = c.parent_id
      ORDER BY COALESCE(p.category_name, c.category_name),
               (c.parent_id IS NOT NULL), c.category_name
    `);
    return res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get categories:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil kategori.' });
  }
};

export const createCategory = async (req, res) => {
  const parsed = parseCategory(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
  const data = parsed.data;
  const parentError = await validateParent(pool, data.parent_id);
  if (parentError) return res.status(400).json({ success: false, message: parentError });

  try {
    const result = await pool.query(`
      INSERT INTO categories (category_name, description, parent_id)
      VALUES ($1, $2, $3)
      RETURNING id, category_name, description, parent_id
    `, [data.category_name, data.description ?? null, data.parent_id]);
    return res.status(201).json({ success: true, message: 'Kategori berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ success: false, message: 'Nama kategori sudah digunakan.' });
    console.error('Create category:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan kategori.' });
  }
};

export const updateCategory = async (req, res) => {
  const parsed = parseCategory(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
  const categoryId = Number(req.params.id);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return res.status(400).json({ success: false, message: 'ID kategori tidak valid.' });
  const data = parsed.data;
  const parentError = await validateParent(pool, data.parent_id, categoryId);
  if (parentError) return res.status(400).json({ success: false, message: parentError });

  try {
    if (data.parent_id !== null) {
      const childCheck = await pool.query('SELECT 1 FROM categories WHERE parent_id = $1 LIMIT 1', [categoryId]);
      if (childCheck.rowCount > 0) return res.status(409).json({ success: false, message: 'Kategori yang memiliki subkategori tidak dapat dipindahkan menjadi subkategori.' });
    }
    const result = await pool.query(`
      UPDATE categories
      SET category_name = $1, description = $2, parent_id = $3
      WHERE id = $4
      RETURNING id, category_name, description, parent_id
    `, [data.category_name, data.description ?? null, data.parent_id, categoryId]);
    if (result.rowCount === 0) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
    return res.json({ success: true, message: 'Kategori berhasil diperbarui.', data: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ success: false, message: 'Nama kategori sudah digunakan.' });
    console.error('Update category:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui kategori.' });
  }
};

export const deleteCategory = async (req, res) => {
  const categoryId = Number(req.params.id);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return res.status(400).json({ success: false, message: 'ID kategori tidak valid.' });
  try {
    const result = await pool.query(`
      DELETE FROM categories c
      WHERE c.id = $1
        AND NOT EXISTS (SELECT 1 FROM items i WHERE i.category_id = c.id)
        AND NOT EXISTS (SELECT 1 FROM categories child WHERE child.parent_id = c.id)
      RETURNING c.id
    `, [categoryId]);
    if (result.rowCount === 0) {
      const exists = await pool.query('SELECT 1 FROM categories WHERE id = $1', [categoryId]);
      if (exists.rowCount === 0) return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
      return res.status(409).json({ success: false, message: 'Kategori masih digunakan barang atau memiliki subkategori.' });
    }
    return res.json({ success: true, message: 'Kategori berhasil dihapus.' });
  } catch (error) {
    if (error.code === '23503') return res.status(409).json({ success: false, message: 'Kategori masih digunakan data lain.' });
    console.error('Delete category:', error);
    return res.status(500).json({ success: false, message: 'Gagal menghapus kategori.' });
  }
};
