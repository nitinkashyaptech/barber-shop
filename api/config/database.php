<?php
/**
 * BarberBook — PDO MySQL 8 Database Connection
 * Uses true prepared statements and hides internal error details from clients.
 */

require_once __DIR__ . '/env.php';
require_once __DIR__ . '/response.php';

function get_db_connection(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = env_value('DB_HOST', '127.0.0.1');
    $port = env_value('DB_PORT', '3306');
    $name = env_value('DB_NAME', 'barberbook');
    $user = env_value('DB_USER', '');
    $pass = env_value('DB_PASS', '');

    if ($user === '') {
        error_log('BarberBook DB config error: DB_USER is missing in .env');
        if (PHP_SAPI === 'cli') {
            fwrite(STDERR, "Database configuration missing. Set DB_USER and DB_PASS in .env.\n");
            exit(1);
        }
        send_error('Database service is not configured yet.', 503);
    }

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);

    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_TIMEOUT            => 5,
        ]);
        return $pdo;
    } catch (PDOException $e) {
        // Log real error privately on the server; never expose credentials or stack traces to clients.
        error_log('BarberBook DB connection failed: ' . $e->getMessage());
        if (PHP_SAPI === 'cli') {
            fwrite(STDERR, "Could not connect to MySQL database. Check .env and MySQL service status.\n");
            exit(1);
        }
        send_error('Database is temporarily unavailable. Please try again shortly.', 503);
    }
}
