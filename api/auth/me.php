<?php
/**
 * BarberBook — GET /api/auth/me.php
 * Returns the currently signed-in admin or shop owner profile (never exposes password_hash).
 */

require_once __DIR__ . '/../config/auth.php';

require_method('GET');
start_secure_session();

$admin = $_SESSION['admin'] ?? null;
if (is_array($admin) && !empty($admin['user_id']) && ($admin['role'] ?? '') === 'ADMIN') {
    send_json([
        'success'  => true,
        'role'     => 'ADMIN',
        'redirect' => './admin.html',
        'admin'    => $admin,
    ]);
}

$owner = $_SESSION['owner'] ?? null;
if (is_array($owner) && !empty($owner['user_id']) && !empty($owner['shop_id'])) {
    send_json([
        'success'  => true,
        'role'     => 'SHOP_OWNER',
        'redirect' => './dashboard.html',
        'owner'    => $owner,
    ]);
}

send_error('Authentication required. Please sign in.', 401);
