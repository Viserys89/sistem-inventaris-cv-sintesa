import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

const ROLE_ALIASES = {
    admin: 'admin',
    owner: 'admin',
    pengguna: 'pengguna',
    staff_admin: 'pengguna',
};

export const normalizeRole = (role) => ROLE_ALIASES[role] || null;

export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    const token = authHeader?.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Akses ditolak. Token tidak ditemukan.',
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({
            success: false,
            message: 'Token tidak valid atau sudah kedaluwarsa.',
        });
    }

    try {
        const result = await pool.query(
            `SELECT u.id, u.name, u.username, u.is_active, u.updated_at, r.role_name
             FROM users u
             JOIN roles r ON r.id = u.role_id
             WHERE u.id = $1`,
            [decoded.id],
        );
        const currentUser = result.rows[0];
        if (!currentUser || !currentUser.is_active) {
            return res.status(401).json({
                success: false,
                message: 'Akun tidak aktif atau sudah tidak tersedia. Silakan masuk kembali.',
            });
        }

        if (decoded.sessionVersion && decoded.sessionVersion !== new Date(currentUser.updated_at).toISOString()) {
            return res.status(401).json({
                success: false,
                message: 'Sesi berakhir karena akun diperbarui. Silakan masuk kembali.',
            });
        }

        const role = normalizeRole(currentUser.role_name);
        if (!role) {
            return res.status(403).json({
                success: false,
                message: 'Role akun tidak dikenali. Hubungi administrator.',
            });
        }

        req.user = {
            ...decoded,
            id: currentUser.id,
            name: currentUser.name,
            username: currentUser.username,
            role,
        };
        return next();
    } catch (error) {
        console.error('Verify authenticated user:', error);
        return res.status(503).json({
            success: false,
            message: 'Sesi tidak dapat diverifikasi saat ini. Coba kembali.',
        });
    }
};

export const authorizeRoles = (...allowedRoles) => (req, res, next) => {
    const allowed = allowedRoles.map(normalizeRole).filter(Boolean);

    if (!req.user?.role || !allowed.includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'Anda tidak memiliki akses untuk melakukan tindakan ini.',
        });
    }

    next();
};
