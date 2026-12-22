<?php
/**
 * BarberBook — GET /api/shop.php?id=1
 * Returns a single active barber shop by ID from MySQL.
 */

require_once __DIR__ . '/config/database.php';

require_method('GET');

$rawId = $_GET['id'] ?? '';
if (!ctype_digit((string)$rawId) || (int)$rawId <= 0) {
    send_error('Invalid shop ID.', 400);
}

$shopId = (int)$rawId;

try {
    $pdo = get_db_connection();
    $stmt = $pdo->prepare(
        'SELECT id, name, area, address, city, hours, chairs, phone, description, services_json, image_url
         FROM shops
         WHERE id = :id AND is_active = 1
         LIMIT 1'
    );
    $stmt->execute([':id' => $shopId]);
    $row = $stmt->fetch();

    if (!$row) {
        send_error('Barber shop not found.', 404);
    }

    $services = [];
    if (!empty($row['services_json'])) {
        $decoded = json_decode((string)$row['services_json'], true);
        if (is_array($decoded)) {
            $services = array_values($decoded);
        }
    }

    send_json([
        'success' => true,
        'shop'    => [
            'id'          => (int)$row['id'],
            'name'        => $row['name'],
            'area'        => $row['area'],
            'address'     => $row['address'],
            'city'        => $row['city'],
            'hours'       => $row['hours'],
            'chairs'      => (int)$row['chairs'],
            'phone'       => $row['phone'],
            'description' => $row['description'],
            'services'    => $services,
            'image_url'   => $row['image_url'],
        ],
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/shop.php failed: ' . $e->getMessage());
    send_error('Failed to load shop details.', 500);
}
