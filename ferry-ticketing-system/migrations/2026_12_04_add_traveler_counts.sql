-- Upgrade an existing database from the PR #1 traveler-count schema.
-- This assumes adult_count, child_count, and senior_count already exist.

-- ALTER TABLE changes the existing bookings table by adding the passenger-category count columns.
ALTER TABLE bookings
ALTER TABLE bookings
    ADD COLUMN regular_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER passenger_count,
    ADD COLUMN student_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER senior_count,
    ADD COLUMN child_ages JSON DEFAULT NULL AFTER student_count,
    ADD COLUMN discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER passenger_type;

-- Preserve old bookings: their prior adult count becomes regular count.
-- Copy the previous adult count into regular_count so existing booking totals remain consistent.
UPDATE bookings
UPDATE bookings
SET regular_count = adult_count,
    student_count = 0,
    child_ages = NULL,
    discount_total = 0.00;

-- Add the Lapu-Lapu embarkation point without duplicating it.
-- Add Lapu-Lapu only when it is not already in the ports table.
INSERT INTO ports (name, city, province, pier)
INSERT INTO ports (name, city, province, pier)
SELECT 'Muelle Osmeña Wharf', 'Lapu-Lapu City', 'Cebu', 'Muelle Osmeña Wharf'
WHERE NOT EXISTS (
    SELECT 1 FROM ports
    WHERE name = 'Muelle Osmeña Wharf' AND city = 'Lapu-Lapu City'
);
