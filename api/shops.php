<?php
/**
 * BarberBook — GET /api/shops.php
 * Returns active barber shops from MySQL with optional name & location filters.
 */

require_once __DIR__ . '/config/database.php';

require_method('GET');

$nameFilter = trim((string)($_GET['name'] ?? ''));
$locationFilter = trim((string)($_GET['location'] ?? ''));

$sql = 'SELECT id, name, area, address, city, hours, chairs, phone, description, services_json, image_url
        FROM shops
        WHERE is_active = 1';
$params = [];

if ($nameFilter !== '') {
    $sql .= ' AND name LIKE :name';
    $params[':name'] = '%' . $nameFilter . '%';
}

if ($locationFilter !== '') {
    $likeLoc = '%' . $locationFilter . '%';
    $sql .= ' AND (area LIKE :loc_area OR address LIKE :loc_address OR city LIKE :loc_city)';
    $params[':loc_area'] = $likeLoc;
    $params[':loc_address'] = $likeLoc;
    $params[':loc_city'] = $likeLoc;
}

$sql .= ' ORDER BY id ASC';

try {
    $pdo = get_db_connection();
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $shops = array_map(function (array $row): array {
        $services = [];
        if (!empty($row['services_json'])) {
            $decoded = json_decode((string)$row['services_json'], true);
            if (is_array($decoded)) {
                $services = array_values($decoded);
            }
        }
        return [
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
        ];
    }, $rows);

    send_json([
        'success' => true,
        'count'   => count($shops),
        'shops'   => $shops,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/shops.php failed: ' . $e->getMessage());
    send_error('Failed to load barber shops.', 500);
}
