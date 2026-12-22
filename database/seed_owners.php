<?php
/**
 * BarberBook — CLI-Only Shop Owner Seeder
 * Creates the 3 initial shop owner accounts with real bcrypt password hashes.
 *
 * Usage (Linux terminal / SSH):
 *   php database/seed_owners.php
 *
 * This script refuses to run over HTTP for security.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI access only.\n");
}

require_once __DIR__ . '/../api/config/database.php';

$owners = [
    [
        'name'  => 'Arjun Verma',
        'email' => 'owner.royal@barberbook.local',
        'phone' => '9800011201',
    ],
    [
        'name'  => 'Imran Siddiqui',
        'email' => 'owner.classic@barberbook.local',
        'phone' => '9800011202',
    ],
    [
        'name'  => 'Rohan Malhotra',
        'email' => 'owner.stylehub@barberbook.local',
        'phone' => '9800011203',
    ],
];

$pdo = get_db_connection();

$checkStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
$insertStmt = $pdo->prepare(
    'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
);

echo "=== BarberBook Shop Owner Seeder ===\n";

$generatedCredentials = [];

foreach ($owners as $owner) {
    $checkStmt->execute([$owner['email']]);
    if ($checkStmt->fetch()) {
        echo "Skipping existing owner: {$owner['email']}\n";
        continue;
    }

    // Generate a unique strong password per owner and store only its bcrypt hash.
    $plainPassword = rtrim(strtr(base64_encode(random_bytes(12)), '+/', '-_'), '=');
    $hash = password_hash($plainPassword, PASSWORD_BCRYPT);

    $insertStmt->execute([
        $owner['name'],
        $owner['email'],
        $owner['phone'],
        $hash,
        'SHOP_OWNER',
    ]);

    $generatedCredentials[] = [
        'email'    => $owner['email'],
        'password' => $plainPassword,
    ];
}

if (count($generatedCredentials) > 0) {
    echo "\nNew shop owner accounts created. SAVE these one-time passwords now:\n";
    echo "--------------------------------------------------------------------\n";
    foreach ($generatedCredentials as $cred) {
        echo "Email: {$cred['email']}  |  Password: {$cred['password']}\n";
    }
    echo "--------------------------------------------------------------------\n";
    echo "Passwords are stored as bcrypt hashes only and cannot be recovered.\n";
} else {
    echo "All sample owner accounts already exist.\n";
}
