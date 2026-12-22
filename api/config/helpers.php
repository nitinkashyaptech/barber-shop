<?php
/**
 * BarberBook — Fixed Slots, IST Timezone & Validation Helpers
 */

date_default_timezone_set('Asia/Kolkata');

function get_fixed_slots(): array
{
    return [
        ['time24' => '10:00:00', 'label' => '10:00 AM'],
        ['time24' => '11:00:00', 'label' => '11:00 AM'],
        ['time24' => '12:00:00', 'label' => '12:00 PM'],
        ['time24' => '13:00:00', 'label' => '01:00 PM'],
        ['time24' => '14:00:00', 'label' => '02:00 PM'],
        ['time24' => '15:00:00', 'label' => '03:00 PM'],
        ['time24' => '16:00:00', 'label' => '04:00 PM'],
        ['time24' => '17:00:00', 'label' => '05:00 PM'],
        ['time24' => '18:00:00', 'label' => '06:00 PM'],
        ['time24' => '19:00:00', 'label' => '07:00 PM'],
    ];
}

function get_allowed_slot_times(): array
{
    return array_column(get_fixed_slots(), 'time24');
}

function is_valid_iso_date(string $date): bool
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        return false;
    }
    $dt = DateTimeImmutable::createFromFormat('Y-m-d', $date);
    return $dt !== false && $dt->format('Y-m-d') === $date;
}

function is_past_date(string $date): bool
{
    $today = (new DateTimeImmutable('today'))->format('Y-m-d');
    return $date < $today;
}

function is_past_slot(string $date, string $time24): bool
{
    $now = new DateTimeImmutable('now');
    $slotDt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $date . ' ' . $time24);
    if (!$slotDt) {
        return true;
    }
    return $slotDt->getTimestamp() <= $now->getTimestamp();
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}
