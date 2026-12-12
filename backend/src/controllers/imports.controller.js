import { randomUUID } from 'crypto';
import { z } from 'zod';
import pool from '../config/db.js';

const decimalStock = z.number()
  .finite()
  .min(0)
  .max(99999999999.999)
  .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7);
const decimalPrice = z.number()
  .finite()
  .min(0)
  .max(9999999999999.99)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6);

const importedItemSchema = z.object({
  name: z.string().trim().min(1).max(150),
  category_id: z.number().int().positive(),
  unit: z.string().trim().min(1).max(30),
  quantity: decimalStock,
  min_stock: decimalStock.default(0),
  quality: z.preprocess(
    (value) => value == null || String(value).trim() === '' ? null : String(value).trim(),
    z.string().max(100).nullable().optional(),
  ),
  description: z.string().nullable().optional(),
  purchase_price: decimalPrice.nullable().optional(),
  selling_price: decimalPrice.nullable().optional(),
});

const importSchema = z.object({
  source_name: z.string().trim().max(255).optional(),
  items: z.array(importedItemSchema).min(1).max(2000),
});

export const importOpeningBalance = async (req, res) => {
  const parsed = importSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Data impor tidak valid.',
    });
  }

  const { items, source_name: sourceName } = parsed.data;
  const seen = new Set();
  for (const item of items) {
    const qualityKey = String(item.quality ?? '').toLocaleLowerCase('id-ID');
    const key = `${item.category_id}:${item.name.toLocaleLowerCase('id-ID')}:${qualityKey}`;
    if (seen.has(key)) {
      return res.status(400).json({
        success: false,
        message: `Barang "${item.name}" tercantum lebih dari sekali pada kategori yang sama.`,
      });
    }
    seen.add(key);
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    await client.query('LOCK TABLE items IN SHARE ROW EXCLUSIVE MODE');

    const categoryIds = [...new Set(items.map((item) => item.category_id))];
    const categoryResult = await client.query(
      'SELECT id FROM categories WHERE id = ANY($1::bigint[])',
      [categoryIds],
    );
    const validCategoryIds = new Set(categoryResult.rows.map((row) => String(row.id)));
    const missingCategory = items.find((item) => !validCategoryIds.has(String(item.category_id)));
    if (missingCategory) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        success: false,
        message: `Kategori untuk barang "${missingCategory.name}" tidak ditemukan.`,
      });
    }

    const existingResult = await client.query(
      `SELECT name, category_id, quality FROM items
       WHERE category_id = ANY($1::bigint[])
         AND lower(name) = ANY($2::text[])`,
      [categoryIds, [...new Set(items.map((item) => item.name.toLocaleLowerCase('id-ID'))) ]],
    );
    const existing = new Set(existingResult.rows.map((row) => `${row.category_id}:${row.name.toLocaleLowerCase('id-ID')}:${String(row.quality ?? '').toLocaleLowerCase('id-ID')}`));
    const duplicate = items.find((item) => existing.has(`${item.category_id}:${item.name.toLocaleLowerCase('id-ID')}:${String(item.quality ?? '').toLocaleLowerCase('id-ID')}`));
    if (duplicate) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: `Barang "${duplicate.name}" sudah ada pada kategori tersebut. Impor dibatalkan tanpa perubahan.`,
      });
    }

    const insertedItems = [];
    for (const item of items) {
      const result = await client.query(`
        INSERT INTO items (
          code, name, category_id, unit, min_stock, current_stock,
          purchase_price, selling_price, description, quality, is_active
        ) VALUES (
          'BRG-' || LPAD(nextval('item_code_seq')::text, 6, '0'),
          $1, $2, $3, $4, 0, $5, $6, $7, $8, TRUE
        )
        RETURNING id, code, name
      `, [
        item.name,
        item.category_id,
        item.unit,
        item.min_stock,
        item.purchase_price ?? null,
        item.selling_price ?? null,
        item.description ?? null,
        item.quality ?? null,
      ]);
      insertedItems.push({ ...result.rows[0], ...item });
    }

    const openingItems = insertedItems.filter((item) => item.quantity > 0);
    let openingTransaction = null;
    if (openingItems.length > 0) {
      const date = new Date().toISOString();
      const transactionCode = `TRX-OPEN-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
      const header = await client.query(`
        INSERT INTO transactions (
          transaction_code, transaction_date, transaction_type,
          reference, user_id, notes
        ) VALUES ($1, $2, 'OPENING_BALANCE', $3, $4, $5)
        RETURNING id, transaction_code
      `, [
        transactionCode,
        date,
        sourceName || 'Impor spreadsheet stok awal',
        req.user.id,
        `Impor stok awal: ${sourceName || 'file spreadsheet'}`,
      ]);
      openingTransaction = header.rows[0];

      for (const item of openingItems) {
        await client.query(`
          INSERT INTO transaction_details (transaction_id, item_id, quantity, unit_price)
          VALUES ($1, $2, $3, $4)
        `, [
          openingTransaction.id,
          item.id,
          item.quantity,
          item.purchase_price ?? null,
        ]);
        await client.query(
          'UPDATE items SET current_stock = $1 WHERE id = $2',
          [item.quantity, item.id],
        );
      }
    }

    await client.query('COMMIT');
    transactionStarted = false;
    return res.status(201).json({
      success: true,
      message: openingItems.length > 0
        ? `${insertedItems.length} barang berhasil diimpor. Stok awal tercatat sebagai OPENING_BALANCE.`
        : `${insertedItems.length} barang berhasil diimpor dengan stok awal nol. Tidak ada transaksi OPENING_BALANCE karena tidak ada jumlah stok positif.`,
      data: {
        imported_count: insertedItems.length,
        opening_balance_count: openingItems.length,
        transaction_code: openingTransaction?.transaction_code ?? null,
        items: insertedItems.map(({ id, code, name, quantity }) => ({ id, code, name, current_stock: quantity })),
      },
    });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    if (error.code === '23503') {
      return res.status(400).json({ success: false, message: 'Kategori pada data impor tidak valid.' });
    }
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Terjadi duplikasi kode barang. Impor dibatalkan.' });
    }
    console.error('Import opening balance:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengimpor stok awal.' });
  } finally {
    client.release();
  }
};
