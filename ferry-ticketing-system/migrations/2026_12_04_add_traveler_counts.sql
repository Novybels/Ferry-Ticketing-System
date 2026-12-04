-- Upgrade an existing database from the PR #1 traveler-count schema.
-- This assumes adult_count, child_count, and senior_count already exist.

ALTER TABLE bookings
    ADD COLUMN regular_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER passenger_count,
    ADD COLUMN student_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER senior_count,
    ADD COLUMN child_ages JSON DEFAULT NULL AFTER student_count,
    ADD COLUMN discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER passenger_type;

-- Preserve old bookings: their prior adult count becomes regular count.
UPDATE bookings
SET regular_count = adult_count,
    student_count = 0,
    child_ages = NULL,
    discount_total = 0.00;

-- Add the Lapu-Lapu embarkation point without duplicating it.
INSERT INTO ports (name, city, province, pier)
SELECT 'Muelle Osmeña Wharf', 'Lapu-Lapu City', 'Cebu', 'Muelle Osmeña Wharf'
WHERE NOT EXISTS (
    SELECT 1 FROM ports
    WHERE name = 'Muelle Osmeña Wharf' AND city = 'Lapu-Lapu City'
);
