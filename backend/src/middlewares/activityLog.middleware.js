import pool from '../config/db.js';

const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const getActivity = (req) => {
  const path = `${req.baseUrl}${req.path}`.replace(/\/$/, '');
  const method = req.method;

  if (path.startsWith('/api/items')) {
    if (method === 'POST') return ['Menambahkan barang', 'item'];
    if (method === 'PUT') return ['Mengubah data barang', 'item'];
    if (method === 'PATCH') return ['Mengubah status barang', 'item'];
  }
  if (path.startsWith('/api/categories')) {
    if (method === 'POST') return ['Menambahkan kategori', 'category'];
    if (method === 'PUT') return ['Mengubah kategori', 'category'];
    if (method === 'DELETE') return ['Menghapus kategori', 'category'];
  }
  if (path.startsWith('/api/projects') && method === 'POST') return ['Menambahkan proyek', 'project'];
  if (path.startsWith('/api/suppliers') && method === 'POST') return ['Menambahkan pemasok', 'supplier'];
  if (path === '/api/users' && method === 'POST') return ['Membuat akun pengguna', 'user'];
  if (/^\/api\/users\/\d+$/.test(path) && method === 'PATCH') return ['Mengubah akun atau role pengguna', 'user'];
  if (/^\/api\/users\/\d+\/reset-password$/.test(path) && method === 'POST') return ['Mereset password pengguna', 'user'];
  if (path === '/api/imports/opening-balance' && method === 'POST') return ['Mengimpor saldo awal', 'import'];
  if (path === '/api/stock-opnames' && method === 'POST') return ['Melakukan stock opname', 'stock_opname'];
  if (path === '/api/transactions/incoming' && method === 'POST') {
    const label = req.body?.transaction_type === 'OPENING_BALANCE'
      ? 'Mencatat saldo awal'
      : 'Mencatat barang masuk';
    return [label, 'transaction'];
  }
  if (path === '/api/transactions/outgoing' && method === 'POST') return ['Mencatat barang keluar', 'transaction'];
  if (path === '/api/transactions/adjustment' && method === 'POST') return ['Menyesuaikan stok barang', 'transaction'];
  return null;
};

export const recordActivity = (req, res, next) => {
  if (!writeMethods.has(req.method) || !req.user?.id) return next();

  const activityData = getActivity(req);
  if (!activityData) return next();

  let responseBody;
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;

    const [activity, entity] = activityData;
    const entityId = req.params?.id ?? responseBody?.data?.id ?? null;
    pool.query(
      'INSERT INTO activity_logs (user_id, activity, entity, entity_id) VALUES ($1, $2, $3, $4)',
      [req.user.id, activity, entity, entityId],
    ).catch((error) => {
      console.error('Record activity log:', error.message);
    });
  });

  return next();
};
