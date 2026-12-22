<?php
/**
 * BarberBook — PATCH / POST /api/admin/owner-password.php
 * Lets admin reset a shop owner's password securely (bcrypt hash).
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
$rawUserId = $body['owner_user_id'] ?? '';
$newPassword = (string)($body['new_password'] ?? '');

if (!is_numeric($rawUserId) || (int)$rawUserId <= 0) {
    send_error('Invalid owner ID.', 400);
}
if (strlen($newPassword) < 8 || strlen($newPassword) > 128) {
    send_error('New password must be between 8 and 128 characters.', 400);
}

$ownerUserId = (int)$rawUserId;
$hash = password_hash($newPassword, PASSWORD_BCRYPT);

try {
    $pdo = get_db_connection();
    $check = $pdo->prepare("SELECT id, email FROM users WHERE id = :id AND role = 'SHOP_OWNER' LIMIT 1");
    $check->execute([':id' => $ownerUserId]);
    $owner = $check->fetch();

    if (!$owner) {
        send_error('Shop owner account not found.', 404);
    }

    $upd = $pdo->prepare("UPDATE users SET password_hash = :hash WHERE id = :id AND role = 'SHOP_OWNER'");
    $upd->execute([
        ':hash' => $hash,
        ':id'   => $ownerUserId,
    ]);

    send_json([
        'success' => true,
        'message' => 'Password updated for ' . $owner['email'] . '.',
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/admin/owner-password.php failed: ' . $e->getMessage());
    send_error('Could not reset owner password.', 500);
}
