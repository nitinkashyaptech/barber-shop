<?php
/**
 * BarberBook — POST /api/auth/login.php
 * Authenticates either a Super Admin or a Shop Owner using bcrypt password_verify().
 * Returns role + redirect path so a single login page serves both panels.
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
                s.id AS shop_id, s.name AS shop_name, s.area, s.city,
                s.is_active, s.approval_status
         FROM users u
         LEFT JOIN shops s ON s.owner_user_id = u.id
         WHERE LOWER(u.email) = :email AND u.role IN ('SHOP_OWNER', 'ADMIN')
         ORDER BY s.id ASC
         LIMIT 1"
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        send_error('Invalid email or password.', 401);
    }

    $role = (string)$user['role'];

    if ($role === 'ADMIN') {
        start_secure_session();
        session_regenerate_id(true);
        unset($_SESSION['owner']);

        $adminData = [
            'user_id' => (int)$user['user_id'],
            'name'    => $user['name'],
            'email'   => $user['email'],
            'role'    => 'ADMIN',
        ];
        $_SESSION['admin'] = $adminData;

        send_json([
            'success'  => true,
            'role'     => 'ADMIN',
            'redirect' => './admin.html',
            'admin'    => $adminData,
        ]);
    }

    // Shop Owner account checks
    if (empty($user['shop_id'])) {
        send_error('No barber shop is linked to this account yet. Please contact the admin.', 403);
    }

    $approval = strtoupper((string)($user['approval_status'] ?? 'APPROVED'));
    if ($approval === 'PENDING') {
        send_error('Your shop is waiting for admin approval. Please check back soon or contact the admin.', 403);
    }
    if ($approval === 'SUSPENDED' || (int)$user['is_active'] !== 1) {
        send_error('Your shop is currently suspended. Please contact the admin to reactivate it.', 403);
    }

    start_secure_session();
    session_regenerate_id(true);
    unset($_SESSION['admin']);

    $ownerData = [
        'user_id'   => (int)$user['user_id'],
        'shop_id'   => (int)$user['shop_id'],
        'name'      => $user['name'],
        'email'     => $user['email'],
        'role'      => 'SHOP_OWNER',
        'shop_name' => $user['shop_name'],
        'area'      => $user['area'],
        'city'      => $user['city'],
    ];

    $_SESSION['owner'] = $ownerData;

    send_json([
        'success'  => true,
        'role'     => 'SHOP_OWNER',
        'redirect' => './dashboard.html',
        'owner'    => $ownerData,
    ]);
} catch (PDOException $e) {
    error_log('BarberBook /api/auth/login.php failed: ' . $e->getMessage());
    send_error('Could not sign in right now. Please try again.', 500);
}
