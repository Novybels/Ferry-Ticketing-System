-- Add separate traveler counts to existing bookings.
-- Run this migration once against the existing ferry_system database
-- before deploying the updated booking API.

ALTER TABLE bookings
    ADD COLUMN adult_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER passenger_count,
    ADD COLUMN child_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER adult_count,
    ADD COLUMN senior_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER child_count;

-- Existing bookings had no per-category breakdown, so preserve their
-- passenger totals as adults rather than silently losing passenger counts.
UPDATE bookings
SET adult_count = passenger_count,
    child_count = 0,
    senior_count = 0;
