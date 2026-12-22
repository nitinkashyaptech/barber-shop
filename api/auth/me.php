<?php
/**
 * BarberBook — GET /api/auth/me.php
 * Returns the currently signed-in shop owner profile (never exposes password_hash).
 */

require_once __DIR__ . '/../config/auth.php';

require_method('GET');
$owner = require_owner_session();

send_json([
    'success' => true,
    'owner'   => $owner,
]);
