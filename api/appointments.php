<?php
/**
 * BarberBook — POST /api/appointments.php
 * Creates a customer appointment inside a MySQL transaction.
 * Database-level UNIQUE index on active_slot_key blocks simultaneous double bookings.
 */

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/helpers.php';
require_once __DIR__ . '/config/rate_limit.php';

require_method('POST');
enforce_rate_limit('book_appointment', 15, 60);

$body = read_json_body();

$rawShopId = $body['shop_id'] ?? '';
$customerName = trim((string)($body['customer_name'] ?? ''));
$customerPhone = preg_replace('/\D+/', '', (string)($body['customer_phone'] ?? ''));
$appointmentDate = trim((string)($body['appointment_date'] ?? ''));
$startTime = trim((string)($body['start_time'] ?? ''));

if (!is_numeric($rawShopId) || (int)$rawShopId <= 0) {
    send_error('Please select a valid barber shop.', 400);
}

$shopId = (int)$rawShopId;

if (strlen($customerName) < 2 || strlen($customerName) > 80 || !preg_match("/^[A-Za-z\s.'-]+$/", $customerName)) {
    send_error('Please enter a valid full name (letters and spaces only).', 400);
}

if (!preg_match('/^[6-9]\d{9}$/', (string)$customerPhone)) {
    send_error('Please enter a valid 10-digit Indian mobile number.', 400);
}

if (!is_valid_iso_date($appointmentDate) || is_past_date($appointmentDate)) {
    send_error('Please choose today or a valid upcoming date.', 400);
}

if (!in_array($startTime, get_allowed_slot_times(), true)) {
    send_error('Please select a valid hourly time slot.', 400);
}

if (is_past_slot($appointmentDate, $startTime)) {
    send_error('That time slot has already passed. Please choose an upcoming slot.', 400);
}

$pdo = get_db_connection();

try {
    $pdo->beginTransaction();

    $shopStmt = $pdo->prepare('SELECT id, name, area, city FROM shops WHERE id = :id AND is_active = 1 LIMIT 1');
    $shopStmt->execute([':id' => $shopId]);
    $shop = $shopStmt->fetch();

    if (!$shop) {
        $pdo->rollBack();
        send_error('Selected barber shop was not found.', 404);
    }

    // Double-check existing active booking inside the transaction
    $checkStmt = $pdo->prepare(
        "SELECT id FROM appointments
         WHERE shop_id = :shop_id
           AND appointment_date = :date
           AND start_time = :start_time
           AND status <> 'CANCELLED'
         LIMIT 1 FOR UPDATE"
    );
    $checkStmt->execute([
        ':shop_id'    => $shopId,
        ':date'       => $appointmentDate,
        ':start_time' => $startTime,
    ]);

    if ($checkStmt->fetch()) {
        $pdo->rollBack();
        send_error('This time slot is already booked. Please choose another available slot.', 409);
    }

    // Generate unique readable booking code
    $bookingCode = 'BB-' . strtoupper(bin2hex(random_bytes(3)));

    $insertStmt = $pdo->prepare(
        'INSERT INTO appointments (booking_code, shop_id, customer_name, customer_phone, appointment_date, start_time, status)
         VALUES (:booking_code, :shop_id, :customer_name, :customer_phone, :appointment_date, :start_time, :status)'
    );
    $insertStmt->execute([
        ':booking_code'     => $bookingCode,
        ':shop_id'          => $shopId,
        ':customer_name'    => $customerName,
        ':customer_phone'   => $customerPhone,
        ':appointment_date' => $appointmentDate,
        ':start_time'       => $startTime,
        ':status'           => 'PENDING',
    ]);

    $newId = (int)$pdo->lastInsertId();
    $pdo->commit();

    send_json([
        'success' => true,
        'message' => 'Appointment booked successfully.',
        'appointment' => [
            'id'               => $newId,
            'booking_code'     => $bookingCode,
            'shop_id'          => $shopId,
            'shop_name'        => $shop['name'],
            'shop_location'    => $shop['area'] . ', ' . $shop['city'],
            'customer_name'    => $customerName,
            'customer_phone'   => $customerPhone,
            'appointment_date' => $appointmentDate,
            'start_time'       => $startTime,
            'status'           => 'PENDING',
        ],
    ], 201);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    // Handle race-condition duplicate key gracefully (MySQL 1062)
    $errorInfo = $e->errorInfo ?? [];
    if (($errorInfo[1] ?? 0) === 1062) {
        send_error('This time slot was just booked by someone else. Please pick another slot.', 409);
    }

    error_log('BarberBook /api/appointments.php failed: ' . $e->getMessage());
    send_error('Could not save your appointment. Please try again.', 500);
}
