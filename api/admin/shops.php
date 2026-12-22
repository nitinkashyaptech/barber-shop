<?php
/**
 * BarberBook — GET / POST /api/admin/shops.php
 * Admin endpoint to list all shops (with owner info & booking counts) and
 * directly add a new barber shop + owner account (approved immediately).
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$admin = require_admin_session();

if ($method === 'GET') {
    $today = (new DateTimeImmutable('today'))->format('Y-m-d');
    try {
        $pdo = get_db_connection();

        $stmt = $pdo->prepare(
            "SELECT s.id, s.owner_user_id, s.name, s.area, s.address, s.city,
                    s.hours, s.chairs, s.phone, s.description, s.services_json,
                    s.is_active, s.approval_status, s.created_at,
                    u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone,
                    (SELECT COUNT(*) FROM appointments a WHERE a.shop_id = s.id) AS total_bookings,
                    (SELECT COUNT(*) FROM appointments a
                      WHERE a.shop_id = s.id AND a.appointment_date = :today AND a.status <> 'CANCELLED') AS today_bookings
             FROM shops s
             INNER JOIN users u ON u.id = s.owner_user_id
             ORDER BY FIELD(s.approval_status, 'PENDING', 'APPROVED', 'SUSPENDED'), s.id DESC"
        );
        $stmt->execute([':today' => $today]);
        $rows = $stmt->fetchAll();

        $totalShops = count($rows);
        $pendingCount = 0;
        $approvedCount = 0;
        $suspendedCount = 0;
        $todayBookingsTotal = 0;

        $shops = [];
        foreach ($rows as $row) {
            $status = strtoupper((string)($row['approval_status'] ?? 'APPROVED'));
            if ($status === 'PENDING') {
                $pendingCount++;
            } elseif ($status === 'SUSPENDED') {
                $suspendedCount++;
            } else {
                $approvedCount++;
            }
            $todayForShop = (int)$row['today_bookings'];
            $todayBookingsTotal += $todayForShop;

            $services = [];
            if (!empty($row['services_json'])) {
                $decoded = json_decode((string)$row['services_json'], true);
                if (is_array($decoded)) {
                    $services = array_values($decoded);
                }
            }

            $shops[] = [
                'id'              => (int)$row['id'],
                'owner_user_id'   => (int)$row['owner_user_id'],
                'name'            => $row['name'],
                'area'            => $row['area'],
                'address'         => $row['address'],
                'city'            => $row['city'],
                'hours'           => $row['hours'],
                'chairs'          => (int)$row['chairs'],
                'phone'           => $row['phone'],
                'description'     => $row['description'],
                'services'        => $services,
                'is_active'       => (int)$row['is_active'] === 1,
                'approval_status' => $status,
                'created_at'      => $row['created_at'],
                'owner_name'      => $row['owner_name'],
                'owner_email'     => $row['owner_email'],
                'owner_phone'     => $row['owner_phone'],
                'total_bookings'  => (int)$row['total_bookings'],
                'today_bookings'  => $todayForShop,
            ];
        }

        send_json([
            'success' => true,
            'admin'   => $admin,
            'stats'   => [
                'total_shops'    => $totalShops,
                'pending_shops'  => $pendingCount,
                'approved_shops' => $approvedCount,
                'suspended_shops'=> $suspendedCount,
                'today_bookings' => $todayBookingsTotal,
            ],
            'shops'   => $shops,
        ]);
    } catch (PDOException $e) {
        error_log('BarberBook GET /api/admin/shops.php failed: ' . $e->getMessage());
        send_error('Could not load shops.', 500);
    }
}

if ($method === 'POST') {
    require_same_origin_for_mutation();
    $body = read_json_body();

    $ownerName   = trim((string)($body['owner_name'] ?? ''));
    $ownerEmail  = strtolower(trim((string)($body['owner_email'] ?? '')));
    $ownerPhone  = preg_replace('/\D+/', '', (string)($body['owner_phone'] ?? ''));
    $ownerPass   = (string)($body['owner_password'] ?? '');

    $shopName    = trim((string)($body['shop_name'] ?? ''));
    $area        = trim((string)($body['area'] ?? ''));
    $address     = trim((string)($body['address'] ?? ''));
    $city        = trim((string)($body['city'] ?? 'Aligarh'));
    $hours       = trim((string)($body['hours'] ?? '10:00 AM – 08:00 PM'));
    $chairsRaw   = $body['chairs'] ?? 3;
    $description = trim((string)($body['description'] ?? ''));
    $servicesRaw = $body['services'] ?? '';

    if (mb_strlen($ownerName) < 2 || mb_strlen($ownerName) > 100) {
        send_error('Please enter owner full name.', 400);
    }
    if ($ownerEmail === '' || !filter_var($ownerEmail, FILTER_VALIDATE_EMAIL) || strlen($ownerEmail) > 150) {
        send_error('Please enter a valid owner email.', 400);
    }
    if (!preg_match('/^[6-9]\d{9}$/', $ownerPhone)) {
        send_error('Please enter a valid 10-digit Indian mobile number.', 400);
    }
    if (strlen($ownerPass) < 8 || strlen($ownerPass) > 128) {
        send_error('Owner password must be at least 8 characters.', 400);
    }
    if (mb_strlen($shopName) < 2 || mb_strlen($shopName) > 120) {
        send_error('Please enter shop name.', 400);
    }
    if (mb_strlen($area) < 2 || mb_strlen($area) > 100) {
        send_error('Please enter shop area.', 400);
    }
    if (mb_strlen($address) < 5 || mb_strlen($address) > 255) {
        send_error('Please enter shop address.', 400);
    }
    if (mb_strlen($city) < 2 || mb_strlen($city) > 100) {
        send_error('Please enter a valid city.', 400);
    }

    $chairs = is_numeric($chairsRaw) ? (int)$chairsRaw : 3;
    if ($chairs < 1 || $chairs > 20) {
        send_error('Chairs must be between 1 and 20.', 400);
    }
    if ($hours === '') {
        $hours = '10:00 AM – 08:00 PM';
    }
    if ($description === '') {
        $description = 'Haircuts, fades, shaves, and beard grooming with advance slot booking.';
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

    $passwordHash = password_hash($ownerPass, PASSWORD_BCRYPT);

    try {
        $pdo = get_db_connection();

        $checkStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
        $checkStmt->execute([':email' => $ownerEmail]);
        if ($checkStmt->fetch()) {
            send_error('An account with this email already exists.', 409);
        }

        $pdo->beginTransaction();

        $userStmt = $pdo->prepare(
            "INSERT INTO users (name, email, phone, password_hash, role)
             VALUES (:name, :email, :phone, :password_hash, 'SHOP_OWNER')"
        );
        $userStmt->execute([
            ':name'          => $ownerName,
            ':email'         => $ownerEmail,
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
                :description, :services_json, NULL, 1, 'APPROVED'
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
            'message' => 'Shop and owner account created and approved.',
            'shop'    => [
                'id'              => $shopId,
                'name'            => $shopName,
                'owner_email'     => $ownerEmail,
                'approval_status' => 'APPROVED',
            ],
        ], 201);
    } catch (PDOException $e) {
        if (isset($pdo) && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ((int)($e->errorInfo[1] ?? 0) === 1062) {
            send_error('An account with this email already exists.', 409);
        }
        error_log('BarberBook POST /api/admin/shops.php failed: ' . $e->getMessage());
        send_error('Could not create shop right now.', 500);
    }
}

header('Allow: GET, POST');
send_error('Method not allowed.', 405);
