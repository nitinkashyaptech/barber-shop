<?php
/**
 * BarberBook — POST /api/auth/register.php
 * Lets a new shop owner create an account and submit their shop for admin approval.
 * Always forces role = 'SHOP_OWNER' and approval_status = 'PENDING' (is_active = 0).
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';
require_once __DIR__ . '/../config/rate_limit.php';

require_method('POST');
require_same_origin_for_mutation();
enforce_rate_limit('owner_register', 8, 600);

$body = read_json_body();

$ownerName  = trim((string)($body['owner_name'] ?? ''));
$email      = strtolower(trim((string)($body['email'] ?? '')));
$ownerPhone = preg_replace('/\D+/', '', (string)($body['phone'] ?? ''));
$password   = (string)($body['password'] ?? '');

$shopName   = trim((string)($body['shop_name'] ?? ''));
$area       = trim((string)($body['area'] ?? ''));
$address    = trim((string)($body['address'] ?? ''));
$city       = trim((string)($body['city'] ?? 'Aligarh'));
$hours      = trim((string)($body['hours'] ?? '10:00 AM – 08:00 PM'));
$chairsRaw  = $body['chairs'] ?? 3;
$description = trim((string)($body['description'] ?? ''));
$servicesRaw = $body['services'] ?? '';

if (mb_strlen($ownerName) < 2 || mb_strlen($ownerName) > 100) {
    send_error('Please enter your full name (2–100 characters).', 400);
}
if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    send_error('Please enter a valid email address.', 400);
}
if (!preg_match('/^[6-9]\d{9}$/', $ownerPhone)) {
    send_error('Please enter a valid 10-digit Indian mobile number.', 400);
}
if (strlen($password) < 8 || strlen($password) > 128) {
    send_error('Password must be between 8 and 128 characters.', 400);
}
if (mb_strlen($shopName) < 2 || mb_strlen($shopName) > 120) {
    send_error('Please enter your shop name (2–120 characters).', 400);
}
if (mb_strlen($area) < 2 || mb_strlen($area) > 100) {
    send_error('Please enter your shop area / locality.', 400);
}
if (mb_strlen($address) < 5 || mb_strlen($address) > 255) {
    send_error('Please enter your shop address.', 400);
}
if (mb_strlen($city) < 2 || mb_strlen($city) > 100) {
    send_error('Please enter a valid city name.', 400);
}

$chairs = is_numeric($chairsRaw) ? (int)$chairsRaw : 3;
if ($chairs < 1 || $chairs > 20) {
    send_error('Number of chairs must be between 1 and 20.', 400);
}
if ($hours === '') {
    $hours = '10:00 AM – 08:00 PM';
}
if (mb_strlen($hours) > 80) {
    send_error('Shop timings must be 80 characters or fewer.', 400);
}
if ($description === '') {
    $description = 'Haircuts, fades, shaves, and beard grooming with advance slot booking.';
}
if (mb_strlen($description) > 600) {
    send_error('Description must be 600 characters or fewer.', 400);
}

$services = [];
if (is_array($servicesRaw)) {
    $parts = $servicesRaw;
} else {
    $parts = explode(',', (string)$servicesRaw);
}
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

$passwordHash = password_hash($password, PASSWORD_BCRYPT);

try {
    $pdo = get_db_connection();

    $checkStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
    $checkStmt->execute([':email' => $email]);
    if ($checkStmt->fetch()) {
        send_error('An account with this email already exists. Please sign in instead.', 409);
    }

    $pdo->beginTransaction();

    $userStmt = $pdo->prepare(
        "INSERT INTO users (name, email, phone, password_hash, role)
         VALUES (:name, :email, :phone, :password_hash, 'SHOP_OWNER')"
    );
    $userStmt->execute([
        ':name'          => $ownerName,
        ':email'         => $email,
        ':phone'         => $ownerPhone,
        ':password_hash' => $passwordHash,
    ]);
    $userId = (int)$pdo->lastInsertId();

    $shopStmt = $pdo->prepare(
        "INSERT INTO shops (
            owner_user_id, name, area, address, city, hours, chairs, phone,
            description, services_json, image_url, is_active, approval_status
         ) VALUES (
            :owner_user_id, :name, :area, :address, :city, :hours, :chairs, :phone,
            :description, :services_json, NULL, 0, 'PENDING'
         )"
    );
    $shopStmt->execute([
        ':owner_user_id' => $userId,
        ':name'          => $shopName,
        ':area'          => $area,
        ':address'       => $address,
        ':city'          => $city,
        ':hours'         => $hours,
        ':chairs'        => $chairs,
        ':phone'         => '+91 ' . $ownerPhone,
        ':description'   => $description,
        ':services_json' => json_encode($services, JSON_UNESCAPED_UNICODE),
    ]);
    $shopId = (int)$pdo->lastInsertId();

    $pdo->commit();

    send_json([
        'success' => true,
        'message' => 'Your shop registration has been submitted! Once the admin approves it, you can sign in and start accepting bookings.',
        'shop'    => [
            'id'              => $shopId,
            'name'            => $shopName,
            'area'            => $area,
            'city'            => $city,
            'approval_status' => 'PENDING',
        ],
    ], 201);
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ((int)($e->errorInfo[1] ?? 0) === 1062) {
        send_error('An account with this email already exists.', 409);
    }
    error_log('BarberBook /api/auth/register.php failed: ' . $e->getMessage());
    send_error('Could not register your shop right now. Please try again.', 500);
}
