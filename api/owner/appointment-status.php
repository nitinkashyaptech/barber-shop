<?php
/**
 * BarberBook — PATCH / POST /api/owner/appointment-status.php
 * Confirms or cancels an appointment strictly belonging to the signed-in owner's shop.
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

$owner = require_owner_session();
require_same_origin_for_mutation();

$ownerShopId = (int)$owner['shop_id'];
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

    // Enforce shop ownership directly in SQL WHERE clause
    $checkStmt = $pdo->prepare(
        'SELECT id, booking_code, status FROM appointments WHERE id = :id AND shop_id = :shop_id LIMIT 1'
    );
    $checkStmt->execute([
        ':id'      => $appointmentId,
        ':shop_id' => $ownerShopId,
    ]);
    $existing = $checkStmt->fetch();

    if (!$existing) {
        send_error('Appointment not found for your shop.', 404);
    }

    if ($existing['status'] === 'CANCELLED' && $nextStatus === 'CONFIRMED') {
        send_error('Cancelled appointments cannot be re-confirmed. Ask the customer to book a fresh slot.', 409);
    }

    $updateStmt = $pdo->prepare(
        'UPDATE appointments SET status = :status WHERE id = :id AND shop_id = :shop_id'
    );
    $updateStmt->execute([
        ':status'  => $nextStatus,
        ':id'      => $appointmentId,
        ':shop_id' => $ownerShopId,
    ]);

    send_json([
        'success' => true,
        'message' => $nextStatus === 'CONFIRMED'
            ? 'Appointment confirmed.'
            : 'Appointment cancelled. Time slot is now available again.',
        'appointment' => [
            'id'           => $appointmentId,
            'booking_code' => $existing['booking_code'],
            'status'       => $nextStatus,
        ],
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/owner/appointment-status.php failed: ' . $e->getMessage());
    send_error('Could not update appointment status.', 500);
}
