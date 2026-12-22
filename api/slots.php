<?php
/**
 * BarberBook — GET /api/slots.php?shop_id=1&date=YYYY-MM-DD
 * Returns all fixed hourly slots and their real-time availability from MySQL.
 */

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/helpers.php';

require_method('GET');

$rawShopId = (string)($_GET['shop_id'] ?? '');
$date = trim((string)($_GET['date'] ?? ''));

if (!ctype_digit($rawShopId) || (int)$rawShopId <= 0) {
    send_error('Please select a valid barber shop.', 400);
}

if (!is_valid_iso_date($date)) {
    send_error('Please select a valid date (YYYY-MM-DD).', 400);
}

if (is_past_date($date)) {
    send_error('Past dates cannot be booked.', 400);
}

$shopId = (int)$rawShopId;

try {
    $pdo = get_db_connection();

    $shopStmt = $pdo->prepare('SELECT id, name FROM shops WHERE id = :id AND is_active = 1 LIMIT 1');
    $shopStmt->execute([':id' => $shopId]);
    if (!$shopStmt->fetch()) {
        send_error('Barber shop not found.', 404);
    }

    $bookedStmt = $pdo->prepare(
        "SELECT start_time
         FROM appointments
         WHERE shop_id = :shop_id
           AND appointment_date = :date
           AND status <> 'CANCELLED'"
    );
    $bookedStmt->execute([
        ':shop_id' => $shopId,
        ':date'    => $date,
    ]);

    $bookedTimes = $bookedStmt->fetchAll(PDO::FETCH_COLUMN);
    $bookedLookup = array_flip($bookedTimes ?: []);

    $slots = array_map(function (array $slot) use ($bookedLookup, $date): array {
        $isBooked = isset($bookedLookup[$slot['time24']]);
        $isPast = is_past_slot($date, $slot['time24']);
        return [
            'time24'    => $slot['time24'],
            'label'     => $slot['label'],
            'booked'    => $isBooked,
            'past'      => $isPast,
            'available' => (!$isBooked && !$isPast),
        ];
    }, get_fixed_slots());

    send_json([
        'success' => true,
        'shop_id' => $shopId,
        'date'    => $date,
        'slots'   => $slots,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/slots.php failed: ' . $e->getMessage());
    send_error('Could not check slot availability.', 500);
}
