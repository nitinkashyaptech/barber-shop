<?php
/**
 * BarberBook — GET /api/admin/appointments.php
 * Returns appointments across all shops for the platform admin panel.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';

require_method('GET');
require_admin_session();

$shopFilter = trim((string)($_GET['shop_id'] ?? ''));

$sql = "SELECT a.id, a.booking_code, a.shop_id, a.customer_name, a.customer_phone,
               a.appointment_date, a.start_time, a.status, a.created_at,
               s.name AS shop_name, s.area AS shop_area
        FROM appointments a
        INNER JOIN shops s ON s.id = a.shop_id";
$params = [];

if ($shopFilter !== '' && is_numeric($shopFilter) && (int)$shopFilter > 0) {
    $sql .= ' WHERE a.shop_id = :shop_id';
    $params[':shop_id'] = (int)$shopFilter;
}

$sql .= ' ORDER BY a.appointment_date DESC, a.start_time ASC, a.id DESC LIMIT 500';

try {
    $pdo = get_db_connection();
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $appointments = array_map(function (array $row): array {
        return [
            'id'               => (int)$row['id'],
            'booking_code'     => $row['booking_code'],
            'shop_id'          => (int)$row['shop_id'],
            'shop_name'        => $row['shop_name'],
            'shop_area'        => $row['shop_area'],
            'customer_name'    => $row['customer_name'],
            'customer_phone'   => $row['customer_phone'],
            'appointment_date' => $row['appointment_date'],
            'start_time'       => $row['start_time'],
            'status'           => $row['status'],
            'created_at'       => $row['created_at'],
        ];
    }, $rows);

    send_json([
        'success'      => true,
        'count'        => count($appointments),
        'appointments' => $appointments,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/admin/appointments.php failed: ' . $e->getMessage());
    send_error('Could not load appointments.', 500);
}
