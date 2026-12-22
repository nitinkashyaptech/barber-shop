<?php
/**
 * BarberBook — Simple IP Rate Limiter (Temp-File Sliding Window)
 * Protects login and booking endpoints from rapid automated abuse without Redis.
 */

require_once __DIR__ . '/response.php';

function enforce_rate_limit(string $bucket, int $maxRequests, int $windowSeconds): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $safeKey = hash('sha256', $bucket . '|' . $ip);
    $file = sys_get_temp_dir() . '/barberbook_rl_' . $safeKey . '.json';
    $now = time();

    $fp = @fopen($file, 'c+');
    if (!$fp) {
        return;
    }

    if (flock($fp, LOCK_EX)) {
        $content = stream_get_contents($fp);
        $timestamps = json_decode($content ?: '[]', true);
        if (!is_array($timestamps)) {
            $timestamps = [];
        }

        $cutoff = $now - $windowSeconds;
        $timestamps = array_values(array_filter($timestamps, function ($ts) use ($cutoff) {
            return is_int($ts) && $ts > $cutoff;
        }));

        if (count($timestamps) >= $maxRequests) {
            flock($fp, LOCK_UN);
            fclose($fp);
            header('Retry-After: ' . $windowSeconds);
            send_error('Too many requests. Please wait a moment and try again.', 429);
        }

        $timestamps[] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($timestamps));
        flock($fp, LOCK_UN);
    }

    fclose($fp);
}
