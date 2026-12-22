<?php
/**
 * BarberBook — PATCH / POST /api/admin/shop-update.php
 * Allows admin to edit any barber shop's details.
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
if (!is_numeric($rawId) || (int)$rawId <= 0) {
    send_error('Invalid shop ID.', 400);
}
$shopId = (int)$rawId;

$shopName    = trim((string)($body['name'] ?? ''));
$area        = trim((string)($body['area'] ?? ''));
$address     = trim((string)($body['address'] ?? ''));
$city        = trim((string)($body['city'] ?? ''));
$hours       = trim((string)($body['hours'] ?? ''));
$phone       = trim((string)($body['phone'] ?? ''));
$chairsRaw   = $body['chairs'] ?? 3;
$description = trim((string)($body['description'] ?? ''));
$servicesRaw = $body['services'] ?? '';

if (mb_strlen($shopName) < 2 || mb_strlen($shopName) > 120) {
    send_error('Shop name must be 2–120 characters.', 400);
}
if (mb_strlen($area) < 2 || mb_strlen($area) > 100) {
    send_error('Area must be 2–100 characters.', 400);
}
if (mb_strlen($address) < 5 || mb_strlen($address) > 255) {
    send_error('Address must be 5–255 characters.', 400);
}
if (mb_strlen($city) < 2 || mb_strlen($city) > 100) {
    send_error('City must be 2–100 characters.', 400);
}
$chairs = is_numeric($chairsRaw) ? (int)$chairsRaw : 3;
if ($chairs < 1 || $chairs > 20) {
    send_error('Chairs must be between 1 and 20.', 400);
}
if ($hours === '') {
    $hours = '10:00 AM – 08:00 PM';
}
if ($description === '') {
    $description = 'Haircuts, fades, shaves, and beard grooming.';
}

$services = [];
$parts = is_array($servicesRaw) ? $servicesRaw : explode(',', (string)$servicesRaw);
foreach ($parts as $item) {
    $clean = trim((string)$item);
    if ($clean !== '' && mb_strlen($clean) <= 60) {
        $services[] = $clean;
    }
    if (count($services) >= 10) {
        break;
    }
}
if (count($services) === 0) {
    $services = ['Haircut', 'Beard Trim', 'Shave'];
}

try {
    $pdo = get_db_connection();
    $check = $pdo->prepare('SELECT id FROM shops WHERE id = :id LIMIT 1');
    $check->execute([':id' => $shopId]);
    if (!$check->fetch()) {
        send_error('Shop not found.', 404);
    }

    $upd = $pdo->prepare(
        'UPDATE shops
         SET name = :name, area = :area, address = :address, city = :city,
             hours = :hours, chairs = :chairs, phone = :phone,
             description = :description, services_json = :services_json
         WHERE id = :id'
    );
    $upd->execute([
        ':name'          => $shopName,
        ':area'          => $area,
        ':address'       => $address,
        ':city'          => $city,
        ':hours'         => $hours,
        ':chairs'        => $chairs,
        ':phone'         => $phone !== '' ? $phone : null,
        ':description'   => $description,
        ':services_json' => json_encode($services, JSON_UNESCAPED_UNICODE),
        ':id'            => $shopId,
    ]);

    send_json([
        'success' => true,
        'message' => 'Shop details updated.',
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/admin/shop-update.php failed: ' . $e->getMessage());
    send_error('Could not update shop details.', 500);
}
