<?php
/**
 * BarberBook — POST /api/auth/logout.php
 */

require_once __DIR__ . '/../config/auth.php';

require_method('POST');
start_secure_session();
require_same_origin_for_mutation();

$_SESSION = [];

if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 3600,
        'path'     => $params['path'],
        'domain'   => $params['domain'],
        'secure'   => $params['secure'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

session_destroy();

send_json([
    'success' => true,
    'message' => 'Logged out successfully.',
]);
