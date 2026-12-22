<?php
/**
 * BarberBook — Consistent JSON Response & Security Headers Helper
 */

function send_security_headers(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Cache-Control: no-store, max-age=0');
}

function send_json(array $payload, int $statusCode = 200): never
{
    http_response_code($statusCode);
    send_security_headers();
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function send_error(string $message, int $statusCode = 400): never
{
    send_json([
        'success' => false,
        'error'   => $message,
    ], $statusCode);
}

function require_method(string $expectedMethod): void
{
    $actual = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if ($actual === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    if ($actual !== strtoupper($expectedMethod)) {
        header('Allow: ' . strtoupper($expectedMethod));
        send_error('Method not allowed.', 405);
    }
}
