<?php
/**
 * BarberBook — Secure PHP Session & Owner Authorization Helpers
 */

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/response.php';

function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
    );

    session_name('BARBERBOOK_SESSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

function require_same_origin_for_mutation(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? '');
    $requestedWith = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';

    if ($origin !== '' && $host !== '') {
        $originHost = parse_url($origin, PHP_URL_HOST);
        $expectedHost = parse_url('http://' . $host, PHP_URL_HOST);
        if ($originHost !== null && $expectedHost !== null && strcasecmp($originHost, $expectedHost) === 0) {
            return;
        }
        send_error('Cross-origin request blocked.', 403);
    }

    if (strcasecmp($requestedWith, 'XMLHttpRequest') === 0) {
        return;
    }

    // Reject cookie-authenticated mutations lacking both matching Origin and custom header
    send_error('Invalid request origin.', 403);
}

function require_owner_session(): array
{
    start_secure_session();
    $owner = $_SESSION['owner'] ?? null;

    if (!is_array($owner) || empty($owner['user_id']) || empty($owner['shop_id'])) {
        send_error('Authentication required. Please sign in.', 401);
    }

    return $owner;
}

function require_admin_session(): array
{
    start_secure_session();
    $admin = $_SESSION['admin'] ?? null;

    if (!is_array($admin) || empty($admin['user_id']) || ($admin['role'] ?? '') !== 'ADMIN') {
        send_error('Admin authentication required. Please sign in.', 401);
    }

    return $admin;
}
