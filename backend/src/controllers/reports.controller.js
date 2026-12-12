import pool from '../config/db.js';

const REPORTS = new Set([
  'stock', 'incoming', 'outgoing', 'project-usage', 'low-stock',
  'adjustments', 'purchase-history', 'sales', 'stock-opname',
]);

const buildItemFilters = (query, itemAlias, values) => {
  const conditions = [];
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(${itemAlias}.name ILIKE $${values.length} OR ${itemAlias}.code ILIKE $${values.length})`);
  }
  if (query.category) {
    const categoryId = Number(query.category);
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0) throw new Error('Kategori tidak valid.');
    values.push(categoryId);
    conditions.push(`${itemAlias}.category_id IN (SELECT id FROM categories WHERE id = $${values.length} OR parent_id = $${values.length})`);
  }
  return conditions;
};

const buildTransactionFilters = (query, aliases, values) => {
  const conditions = buildItemFilters(query, aliases.item, values);
  for (const dateValue of [query.start_date, query.end_date]) {
    if (dateValue && (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(Date.parse(`${dateValue}T00:00:00Z`)))) {
      throw new Error('Tanggal tidak valid.');
    }
  }
  if (query.start_date) {
    values.push(query.start_date);
    conditions.push(`${aliases.transaction}.transaction_date >= $${values.length}::date`);
  }
  if (query.end_date) {
    values.push(query.end_date);
    conditions.push(`${aliases.transaction}.transaction_date < ($${values.length}::date + INTERVAL '1 day')`);
  }
  if (query.project) {
    const projectId = Number(query.project);
    if (!Number.isSafeInteger(projectId) || projectId <= 0) throw new Error('Proyek tidak valid.');
    values.push(projectId);
    conditions.push(`${aliases.detail}.project_id = $${values.length}`);
  }
  return conditions;
};

export const getReport = async (req, res) => {
  const { type } = req.params;
  if (!REPORTS.has(type)) {
    return res.status(400).json({ success: false, message: 'Jenis laporan tidak dikenal.' });
  }

  const values = [];
  try {
    let sql;
    if (type === 'stock' || type === 'low-stock') {
      const conditions = buildItemFilters(req.query, 'i', values);
      conditions.push('i.is_active = TRUE');
      if (type === 'low-stock') conditions.push('i.min_stock > 0 AND i.current_stock <= i.min_stock');
      sql = `
        SELECT i.code, i.name, c.category_name, p.category_name AS parent_category,
               i.quality, i.unit, i.current_stock, i.min_stock,
               CASE WHEN i.current_stock = 0 THEN 'habis'
                    WHEN i.current_stock <= i.min_stock THEN 'hampir habis'
                    ELSE 'tersedia' END AS stock_status
        FROM items i
        LEFT JOIN categories c ON c.id = i.category_id
        LEFT JOIN categories p ON p.id = c.parent_id
        WHERE ${conditions.join(' AND ')}
        ORDER BY i.name ASC
        LIMIT 5000
      `;
    } else if (type === 'stock-opname') {
      const conditions = buildItemFilters(req.query, 'i', values);
      for (const dateValue of [req.query.start_date, req.query.end_date]) {
        if (dateValue && (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(Date.parse(`${dateValue}T00:00:00Z`)))) {
          throw new Error('Tanggal tidak valid.');
        }
      }
      if (req.query.start_date) {
        values.push(req.query.start_date);
        conditions.push(`o.opname_date >= $${values.length}::date`);
      }
      if (req.query.end_date) {
        values.push(req.query.end_date);
        conditions.push(`o.opname_date < ($${values.length}::date + INTERVAL '1 day')`);
      }
      sql = `
        SELECT o.opname_code, o.opname_date AS transaction_date, i.code AS item_code,
               i.name AS item_name, c.category_name, i.quality, i.unit,
               od.system_stock, od.physical_stock, od.difference, od.reason,
               u.name AS recorded_by
        FROM stock_opnames o
        JOIN stock_opname_details od ON od.stock_opname_id = o.id
        JOIN items i ON i.id = od.item_id
        LEFT JOIN categories c ON c.id = i.category_id
        JOIN users u ON u.id = o.user_id
        ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
        ORDER BY o.opname_date DESC, o.id DESC, od.id ASC
        LIMIT 5000
      `;
    } else {
      const conditions = buildTransactionFilters(req.query, { item: 'i', transaction: 't', detail: 'td' }, values);
      let fields = `t.transaction_code, t.transaction_date, t.transaction_type,
                    i.code AS item_code, i.name AS item_name, i.quality,
                    c.category_name, td.quantity, i.unit, u.name AS recorded_by`;
      let joins = `JOIN transaction_details td ON td.transaction_id = t.id
                   JOIN items i ON i.id = td.item_id
                   LEFT JOIN categories c ON c.id = i.category_id
                   LEFT JOIN users u ON u.id = t.user_id`;

      if (type === 'incoming') {
        conditions.push(`t.transaction_type IN ('OPENING_BALANCE','IN_PURCHASE','IN_PRODUCTION','IN_RETURN','ADJUSTMENT_IN')`);
        fields += ', td.unit_price, s.name AS supplier_name';
        joins += ' LEFT JOIN suppliers s ON s.id = t.supplier_id';
      } else if (type === 'outgoing') {
        conditions.push(`t.transaction_type IN ('OUT_PROJECT','OUT_PRODUCTION','OUT_SALE','OUT_DAMAGED','OUT_LOST','ADJUSTMENT_OUT')`);
        fields += ', p.project_code, p.project_name';
        joins += ' LEFT JOIN projects p ON p.id = td.project_id';
      } else if (type === 'project-usage') {
        conditions.push("t.transaction_type = 'OUT_PROJECT'");
        fields += ', p.project_code, p.project_name';
        joins += ' JOIN projects p ON p.id = td.project_id';
      } else if (type === 'adjustments') {
        conditions.push("t.transaction_type IN ('ADJUSTMENT_IN','ADJUSTMENT_OUT')");
        fields += ', sa.system_stock, sa.physical_stock, sa.difference, sa.reason';
        joins += ' JOIN stock_adjustments sa ON sa.transaction_id = t.id';
      } else if (type === 'purchase-history') {
        conditions.push("t.transaction_type = 'IN_PURCHASE'");
        fields += ', td.unit_price, s.name AS supplier_name';
        joins += ' LEFT JOIN suppliers s ON s.id = t.supplier_id';
      } else if (type === 'sales') {
        conditions.push("t.transaction_type = 'OUT_SALE'");
        fields += ', td.unit_price, p.project_code, p.project_name';
        joins += ' LEFT JOIN projects p ON p.id = td.project_id';
      }

      sql = `SELECT ${fields} FROM transactions t ${joins}
             WHERE ${conditions.join(' AND ')}
             ORDER BY t.transaction_date DESC, t.id DESC, td.id DESC
             LIMIT 5000`;
    }

    const result = await pool.query(sql, values);
    return res.json({ success: true, data: result.rows, limit: 5000 });
  } catch (error) {
    if (['Kategori tidak valid.', 'Proyek tidak valid.', 'Tanggal tidak valid.'].includes(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Get report:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil laporan.' });
  }
};
