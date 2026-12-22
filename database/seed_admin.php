<?php
/**
 * BarberBook — CLI-Only Super Admin Seeder / Password Reset
 * Creates the initial ADMIN account with a real bcrypt hash printed once to stdout,
 * or lets you interactively set/reset your admin email & password.
 *
 * Usage:
 *   php database/seed_admin.php          (auto-create initial admin if none exists)
 *   php database/seed_admin.php --reset  (interactive email & password setup/reset)
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI access only.\n");
}

require_once __DIR__ . '/../api/config/database.php';

$pdo = get_db_connection();
$isReset = in_array('--reset', $argv, true);

echo "=== BarberBook Admin Account Setup ===\n";

if ($isReset) {
    echo "Admin email (default: admin@barberbook.local): ";
    $email = strtolower(trim((string)fgets(STDIN)));
    if ($email === '') {
        $email = 'admin@barberbook.local';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fwrite(STDERR, "Invalid email address.\n");
        exit(1);
    }

    echo "Admin name (default: Platform Admin): ";
    $name = trim((string)fgets(STDIN));
    if ($name === '') {
        $name = 'Platform Admin';
    }

    echo "New password (min 8 chars): ";
    if (function_exists('system') && stripos(PHP_OS, 'WIN') === false) {
        system('stty -echo');
    }
    $plainPassword = trim((string)fgets(STDIN));
    if (function_exists('system') && stripos(PHP_OS, 'WIN') === false) {
        system('stty echo');
        echo "\n";
    }

    if (strlen($plainPassword) < 8) {
        fwrite(STDERR, "Password must be at least 8 characters.\n");
        exit(1);
    }

    $hash = password_hash($plainPassword, PASSWORD_BCRYPT);
    $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
    $check->execute([':email' => $email]);
    $existing = $check->fetch();

    if ($existing) {
        $upd = $pdo->prepare(
            "UPDATE users SET name = :name, password_hash = :hash, role = 'ADMIN' WHERE id = :id"
        );
        $upd->execute([
            ':name' => $name,
            ':hash' => $hash,
            ':id'   => (int)$existing['id'],
        ]);
        echo "Admin account updated for: {$email}\n";
    } else {
        $ins = $pdo->prepare(
            "INSERT INTO users (name, email, phone, password_hash, role) VALUES (:name, :email, NULL, :hash, 'ADMIN')"
        );
        $ins->execute([
            ':name'  => $name,
            ':email' => $email,
            ':hash'  => $hash,
        ]);
        echo "Admin account created for: {$email}\n";
    }
    exit(0);
}

$existingAdmin = $pdo->query("SELECT id, email FROM users WHERE role = 'ADMIN' LIMIT 1")->fetch();
if ($existingAdmin) {
    echo "Skipping existing admin account: {$existingAdmin['email']}\n";
    echo "To set a new password, run: sudo php /var/www/barberbook/database/seed_admin.php --reset\n";
    exit(0);
}

$email = 'admin@barberbook.local';
$plainPassword = rtrim(strtr(base64_encode(random_bytes(12)), '+/', '-_'), '=');
$hash = password_hash($plainPassword, PASSWORD_BCRYPT);

$ins = $pdo->prepare(
    "INSERT INTO users (name, email, phone, password_hash, role) VALUES (:name, :email, NULL, :hash, 'ADMIN')"
);
$ins->execute([
    ':name'  => 'Platform Admin',
    ':email' => $email,
    ':hash'  => $hash,
]);

echo "\nNew ADMIN account created. SAVE this one-time password now:\n";
echo "--------------------------------------------------------------------\n";
echo "Email: {$email}  |  Password: {$plainPassword}\n";
echo "--------------------------------------------------------------------\n";
echo "Change it anytime with: sudo php /var/www/barberbook/database/seed_admin.php --reset\n";
