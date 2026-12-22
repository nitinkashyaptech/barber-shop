<?php
/**
 * BarberBook — POST /api/auth/login.php
 * Authenticates a shop owner using bcrypt password_verify() and starts a secure session.
 */

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/auth.php';
require_once __DIR__ . '/../config/rate_limit.php';

require_method('POST');
enforce_rate_limit('owner_login', 10, 300);

$body = read_json_body();
$email = strtolower(trim((string)($body['email'] ?? '')));
$password = (string)($body['password'] ?? '');

if ($email === '' || $password === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    send_error('Please enter a valid email address and password.', 400);
}

try {
    $pdo = get_db_connection();
    $stmt = $pdo->prepare(
        "SELECT u.id AS user_id, u.name, u.email, u.password_hash, u.role,
                s.id AS shop_id, s.name AS shop_name, s.area, s.city
         FROM users u
         INNER JOIN shops s ON s.owner_user_id = u.id
         WHERE LOWER(u.email) = :email AND u.role = 'SHOP_OWNER' AND s.is_active = 1
         LIMIT 1"
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        send_error('Invalid email or password.', 401);
    }

    start_secure_session();
    session_regenerate_id(true);

    $ownerData = [
        'user_id'   => (int)$user['user_id'],
        'shop_id'   => (int)$user['shop_id'],
        'name'      => $user['name'],
        'email'     => $user['email'],
        'shop_name' => $user['shop_name'],
        'area'      => $user['area'],
        'city'      => $user['city'],
    ];

    $_SESSION['owner'] = $ownerData;

    send_json([
        'success' => true,
        'owner'   => $ownerData,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/auth/login.php failed: ' . $e->getMessage());
    send_error('Could not sign in right now. Please try again.', 500);
}
