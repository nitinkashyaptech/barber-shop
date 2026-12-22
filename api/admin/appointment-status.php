<?php
/**
 * BarberBook — PATCH / POST /api/admin/appointment-status.php
 * Lets admin confirm or cancel any appointment across all shops.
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
$rawId = $body['id'] ?? '';
$nextStatus = strtoupper(trim((string)($body['status'] ?? '')));

if (!is_numeric($rawId) || (int)$rawId <= 0) {
    send_error('Invalid appointment ID.', 400);
}
if (!in_array($nextStatus, ['CONFIRMED', 'CANCELLED'], true)) {
    send_error('Invalid status. Allowed values: CONFIRMED, CANCELLED.', 400);
}

$appointmentId = (int)$rawId;

try {
    $pdo = get_db_connection();
    $check = $pdo->prepare('SELECT id, booking_code, status FROM appointments WHERE id = :id LIMIT 1');
    $check->execute([':id' => $appointmentId]);
    $existing = $check->fetch();

    if (!$existing) {
        send_error('Appointment not found.', 404);
    }

    if ($existing['status'] === 'CANCELLED' && $nextStatus === 'CONFIRMED') {
        send_error('Cancelled appointments cannot be re-confirmed.', 409);
    }

    $upd = $pdo->prepare('UPDATE appointments SET status = :status WHERE id = :id');
    $upd->execute([
        ':status' => $nextStatus,
        ':id'     => $appointmentId,
    ]);

    send_json([
        'success' => true,
        'message' => $nextStatus === 'CONFIRMED'
            ? 'Appointment confirmed.'
            : 'Appointment cancelled. Time slot is now available again.',
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/admin/appointment-status.php failed: ' . $e->getMessage());
    send_error('Could not update appointment status.', 500);
}
