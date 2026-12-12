import { randomUUID } from 'crypto';
import { z } from 'zod';
import pool from '../config/db.js';

const stockValue = z.number()
  .finite()
  .min(0)
  .max(99999999999.999)
  .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7, 'Stok maksimal 3 angka desimal');

const opnameSchema = z.object({
  opname_date: z.string().datetime().optional(),
  notes: z.string().trim().nullable().optional(),
  items: z.array(z.object({
    item_id: z.coerce.number().int().positive(),
    physical_stock: stockValue,
    reason: z.string().trim().nullable().optional(),
  })).min(1).max(1000),
});

export const createStockOpname = async (req, res) => {
  const parsed = opnameSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Data stock opname tidak valid.' });
  }
  const { items, notes } = parsed.data;
  if (new Set(items.map((item) => item.item_id)).size !== items.length) {
    return res.status(400).json({ success: false, message: 'Barang yang sama hanya boleh dicatat satu kali per opname.' });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    const itemIds = items.map((item) => item.item_id);
    const currentItems = await client.query(`
      SELECT id, code, name, current_stock
      FROM items
      WHERE id = ANY($1::bigint[]) AND is_active = TRUE
      ORDER BY id
      FOR UPDATE
    `, [itemIds]);
    if (currentItems.rowCount !== items.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ success: false, message: 'Ada barang yang tidak ditemukan atau tidak aktif. Tidak ada perubahan yang disimpan.' });
    }

    const opnameDate = parsed.data.opname_date || new Date().toISOString();
    const opnameCode = `OPN-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const header = await client.query(`
      INSERT INTO stock_opnames (opname_code, opname_date, notes, user_id)
      VALUES ($1, $2, $3, $4)
      RETURNING id, opname_code, opname_date
    `, [opnameCode, opnameDate, notes || null, req.user.id]);
    const opname = header.rows[0];
    const itemById = new Map(currentItems.rows.map((item) => [String(item.id), item]));
    const resultItems = [];
    let adjustmentCount = 0;

    for (const entry of items) {
      const item = itemById.get(String(entry.item_id));
      const systemStock = Number(item.current_stock);
      const physicalStock = entry.physical_stock;
      const difference = Number((physicalStock - systemStock).toFixed(3));
      const reason = entry.reason?.trim() || null;

      await client.query(`
        INSERT INTO stock_opname_details (
          stock_opname_id, item_id, system_stock, physical_stock, reason
        ) VALUES ($1, $2, $3, $4, $5)
      `, [opname.id, item.id, item.current_stock, physicalStock, reason]);

      let adjustmentCode = null;
      if (difference !== 0) {
        const type = difference > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT';
        adjustmentCode = `TRX-ADJ-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
        const transaction = await client.query(`
          INSERT INTO transactions (
            transaction_code, transaction_date, transaction_type,
            reference, user_id, notes
          ) VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id
        `, [adjustmentCode, opnameDate, type, opname.opname_code, req.user.id, reason || notes || `Penyesuaian dari stock opname ${opname.opname_code}`]);
        const transactionId = transaction.rows[0].id;
        await client.query(`
          INSERT INTO transaction_details (transaction_id, item_id, quantity)
          VALUES ($1, $2, $3)
        `, [transactionId, item.id, Math.abs(difference)]);
        await client.query(`
          INSERT INTO stock_adjustments (
            item_id, transaction_id, system_stock, physical_stock, reason, adjustment_date, user_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [item.id, transactionId, item.current_stock, physicalStock, reason || `Stock opname ${opname.opname_code}`, opnameDate, req.user.id]);
        await client.query('UPDATE items SET current_stock = $1 WHERE id = $2', [physicalStock, item.id]);
        adjustmentCount += 1;
      }

      resultItems.push({
        item_id: item.id,
        code: item.code,
        name: item.name,
        system_stock: systemStock,
        physical_stock: physicalStock,
        difference,
        reason,
        adjustment_code: adjustmentCode,
      });
    }

    await client.query('COMMIT');
    transactionStarted = false;
    return res.status(201).json({
      success: true,
      message: `Stock opname ${opname.opname_code} berhasil. ${items.length} barang dihitung, ${adjustmentCount} barang disesuaikan.`,
      data: { ...opname, counted_count: items.length, adjustment_count: adjustmentCount, items: resultItems },
    });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    console.error('Create stock opname:', error);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan stock opname. Tidak ada perubahan yang disimpan.' });
  } finally {
    client.release();
  }
};
