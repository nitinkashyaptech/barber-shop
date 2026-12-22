<?php
/**
 * BarberBook — GET /api/owner/appointments.php
 * Returns overview counts and appointments belonging strictly to the signed-in owner's shop.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';

require_method('GET');
$owner = require_owner_session();
$ownerShopId = (int)$owner['shop_id'];

$today = (new DateTimeImmutable('today'))->format('Y-m-d');

try {
    $pdo = get_db_connection();

    $stmt = $pdo->prepare(
        'SELECT id, booking_code, customer_name, customer_phone, appointment_date, start_time, status, created_at
         FROM appointments
         WHERE shop_id = :shop_id
         ORDER BY appointment_date ASC, start_time ASC, id DESC'
    );
    $stmt->execute([':shop_id' => $ownerShopId]);
    $rows = $stmt->fetchAll();

    $total = count($rows);
    $todayCount = 0;
    $pending = 0;
    $confirmed = 0;

    $appointments = [];
    foreach ($rows as $row) {
        if ($row['appointment_date'] === $today && $row['status'] !== 'CANCELLED') {
            $todayCount++;
        }
        if ($row['status'] === 'PENDING') {
            $pending++;
        } elseif ($row['status'] === 'CONFIRMED') {
            $confirmed++;
        }

        $appointments[] = [
            'id'               => (int)$row['id'],
            'booking_code'     => $row['booking_code'],
            'shop_id'          => $ownerShopId,
            'customer_name'    => $row['customer_name'],
            'customer_phone'   => $row['customer_phone'],
            'appointment_date' => $row['appointment_date'],
            'start_time'       => $row['start_time'],
            'status'           => $row['status'],
            'created_at'       => $row['created_at'],
        ];
    }

    send_json([
        'success' => true,
        'owner'   => $owner,
        'stats'   => [
            'total'     => $total,
            'today'     => $todayCount,
            'pending'   => $pending,
            'confirmed' => $confirmed,
        ],
        'appointments' => $appointments,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/owner/appointments.php failed: ' . $e->getMessage());
    send_error('Could not load appointments.', 500);
}
