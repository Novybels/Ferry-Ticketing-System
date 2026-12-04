-- Add traveler categories, child ages, discounts, and the Lapu-Lapu port.
-- Run this migration once against an existing database based on main.

ALTER TABLE bookings
    ADD COLUMN regular_count INT UNSIGNED NOT NULL DEFAULT 1 AFTER passenger_count,
    ADD COLUMN child_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER regular_count,
    ADD COLUMN senior_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER child_count,
    ADD COLUMN student_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER senior_count,
    ADD COLUMN child_ages JSON DEFAULT NULL AFTER student_count,
    ADD COLUMN discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER passenger_type;

-- Existing bookings did not store category counts. Preserve their totals
-- as regular passengers instead of changing their passenger_count.
UPDATE bookings
SET regular_count = passenger_count,
    child_count = 0,
    senior_count = 0,
    student_count = 0,
    child_ages = NULL,
    discount_total = 0.00;

-- Add the Lapu-Lapu embarkation point without duplicating it on reruns.
INSERT INTO ports (name, city, province, pier)
SELECT 'Muelle Osmeña Wharf', 'Lapu-Lapu City', 'Cebu', 'Muelle Osmeña Wharf'
WHERE NOT EXISTS (
    SELECT 1 FROM ports
    WHERE name = 'Muelle Osmeña Wharf' AND city = 'Lapu-Lapu City'
);
