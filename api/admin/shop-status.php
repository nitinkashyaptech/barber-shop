<?php
/**
 * BarberBook — PATCH / POST /api/admin/shop-status.php
 * Approves or suspends a shop (syncs approval_status and is_active).
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($method !== 'PATCH' && $method !== 'POST') {
    header('Allow: PATCH, POST');
    send_error('Method not allowed.', 405);
}

require_admin_session();
require_same_origin_for_mutation();

$body = read_json_body();
$rawId = $body['shop_id'] ?? '';
$status = strtoupper(trim((string)($body['approval_status'] ?? '')));

if (!is_numeric($rawId) || (int)$rawId <= 0) {
    send_error('Invalid shop ID.', 400);
}
if (!in_array($status, ['APPROVED', 'SUSPENDED'], true)) {
    send_error('Invalid status. Allowed values: APPROVED, SUSPENDED.', 400);
}

$shopId = (int)$rawId;
$isActive = $status === 'APPROVED' ? 1 : 0;

try {
    $pdo = get_db_connection();
    $check = $pdo->prepare('SELECT id, name FROM shops WHERE id = :id LIMIT 1');
    $check->execute([':id' => $shopId]);
    $shop = $check->fetch();

    if (!$shop) {
        send_error('Shop not found.', 404);
    }

    $upd = $pdo->prepare(
        'UPDATE shops SET approval_status = :status, is_active = :is_active WHERE id = :id'
    );
    $upd->execute([
        ':status'    => $status,
        ':is_active' => $isActive,
        ':id'        => $shopId,
    ]);

    send_json([
        'success' => true,
        'message' => $status === 'APPROVED'
            ? $shop['name'] . ' is now live for bookings.'
            : $shop['name'] . ' has been suspended and hidden from customers.',
        'shop' => [
            'id'              => $shopId,
            'approval_status' => $status,
            'is_active'       => $isActive === 1,
        ],
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/admin/shop-status.php failed: ' . $e->getMessage());
    send_error('Could not update shop status.', 500);
}
