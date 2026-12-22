<?php
/**
 * BarberBook — Idempotent Schema Migration (Existing EC2 Databases)
 * Upgrades users.role to support ADMIN and adds shops.approval_status
 * without touching or deleting any existing records.
 *
 * Usage (CLI only):
 *   php database/migrate_admin.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI access only.\n");
}

require_once __DIR__ . '/../api/config/database.php';

$pdo = get_db_connection();

echo "=== BarberBook Admin Panel Migration ===\n";

// 1. Ensure users.role includes ADMIN
$roleCol = $pdo->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch();
if ($roleCol && strpos((string)$roleCol['Type'], "'ADMIN'") === false) {
    $pdo->exec(
        "ALTER TABLE users MODIFY COLUMN role ENUM('CUSTOMER', 'SHOP_OWNER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER'"
    );
    echo "Updated users.role enum to include ADMIN.\n";
} else {
    echo "users.role already supports ADMIN.\n";
}

// 2. Ensure shops.approval_status exists (default APPROVED for existing shops)
$statusCol = $pdo->query("SHOW COLUMNS FROM shops LIKE 'approval_status'")->fetch();
if (!$statusCol) {
    $pdo->exec(
        "ALTER TABLE shops ADD COLUMN approval_status ENUM('PENDING', 'APPROVED', 'SUSPENDED') NOT NULL DEFAULT 'APPROVED' AFTER is_active"
    );
    $pdo->exec(
        "UPDATE shops SET approval_status = IF(is_active = 1, 'APPROVED', 'SUSPENDED')"
    );
    echo "Added shops.approval_status column and synced existing shops.\n";
} else {
    echo "shops.approval_status already exists.\n";
}

// 3. Ensure index exists
$idx = $pdo->query("SHOW INDEX FROM shops WHERE Key_name = 'idx_shops_approval'")->fetch();
if (!$idx) {
    $pdo->exec("ALTER TABLE shops ADD KEY idx_shops_approval (approval_status)");
    echo "Added idx_shops_approval index.\n";
}

echo "Migration complete.\n";
