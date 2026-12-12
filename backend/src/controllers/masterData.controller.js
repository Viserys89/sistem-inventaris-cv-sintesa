import pool from '../config/db.js';
import { z } from 'zod';

const projectSchema = z.object({
  project_code: z.string().trim().min(1, 'Kode proyek wajib diisi').max(50),
  project_name: z.string().trim().min(1, 'Nama proyek wajib diisi').max(150),
  customer_name: z.string().trim().max(150).nullable().optional(),
  project_type: z.string().trim().max(100).nullable().optional(),
  project_date: z.string().date().nullable().optional(),
  status: z.enum(['ongoing', 'completed', 'paused']).default('ongoing'),
  notes: z.string().trim().nullable().optional(),
});

const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Nama pemasok wajib diisi').max(150),
  contact: z.string().trim().max(50).nullable().optional(),
  address: z.string().trim().nullable().optional(),
});

const blankToNull = (value) => value === '' ? null : value;

export const getProjects = async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, project_code, project_name, customer_name,
             project_type, project_date, status, notes
      FROM projects
      ORDER BY id DESC
    `);
    return res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get projects:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data proyek.' });
  }
};

export const createProject = async (req, res) => {
  const body = req.body ?? {};
  const parsed = projectSchema.safeParse({
    ...body,
    customer_name: blankToNull(body.customer_name),
    project_type: blankToNull(body.project_type),
    project_date: blankToNull(body.project_date),
    notes: blankToNull(body.notes),
  });
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
  }

  const data = parsed.data;
  try {
    const result = await pool.query(`
      INSERT INTO projects (
        project_code, project_name, customer_name,
        project_type, project_date, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, project_code, project_name, customer_name,
                project_type, project_date, status, notes
    `, [
      data.project_code,
      data.project_name,
      data.customer_name ?? null,
      data.project_type ?? null,
      data.project_date ?? null,
      data.status,
      data.notes ?? null,
    ]);
    return res.status(201).json({ success: true, message: 'Proyek berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Kode proyek sudah digunakan.' });
    }
    console.error('Create project:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan proyek.' });
  }
};

export const getSuppliers = async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, contact, address
      FROM suppliers
      ORDER BY name ASC, id ASC
    `);
    return res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get suppliers:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data pemasok.' });
  }
};

export const createSupplier = async (req, res) => {
  const body = req.body ?? {};
  const parsed = supplierSchema.safeParse({
    ...body,
    name: body.name,
    contact: blankToNull(body.contact),
    address: blankToNull(body.address),
  });
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
  }

  const data = parsed.data;
  try {
    const result = await pool.query(`
      INSERT INTO suppliers (name, contact, address)
      VALUES ($1, $2, $3)
      RETURNING id, name, contact, address
    `, [data.name, data.contact ?? null, data.address ?? null]);
    return res.status(201).json({ success: true, message: 'Pemasok berhasil ditambahkan.', data: result.rows[0] });
  } catch (error) {
    console.error('Create supplier:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan pemasok.' });
  }
};
