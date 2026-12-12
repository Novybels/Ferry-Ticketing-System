-- Lapu-Lapu to Cebu City / CTU Main reference route
-- Apply once to the existing ferry_system database.
-- Fare and duration are reference estimates: PHP 35 and about 20 minutes.
-- The 30-minute departure slots below are indicative demo entries, NOT
-- an official current timetable. Verify current operations with Metro Ferry.
-- CTU Main is reached by land from Cebu Pier 3; it is not a ferry terminal.

USE ferry_system;

-- Ensure the named demonstration operator exists before the route refers to its ID.
INSERT INTO operators (name, type, website)
INSERT INTO operators (name, type, website)
SELECT 'Metro Ferry Inc.', 'mixed', NULL
WHERE NOT EXISTS (
    SELECT 1 FROM operators WHERE name IN ('Metro Ferry Inc.', 'Metro Ferry Inc')
);

-- Add this reference route only if the same operator/origin/destination combination is not already stored.
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours)
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours)
SELECT op.id, origin.id, destination.id, 35.00, 0.33
FROM operators op
JOIN ports origin
  ON origin.name = 'Muelle Osmeña Wharf'
 AND origin.city = 'Lapu-Lapu City'
JOIN ports destination
  ON destination.name = 'Cebu Pier 3'
 AND destination.city = 'Cebu City'
WHERE op.name IN ('Metro Ferry Inc.', 'Metro Ferry Inc')
  AND NOT EXISTS (
      SELECT 1 FROM routes existing
      WHERE existing.operator_id = op.id
        AND existing.origin_port_id = origin.id
        AND existing.destination_port_id = destination.id
  );

-- Add indicative sample departure slots for testing; these are not published ferry times.
INSERT INTO schedules (route_id, departure_time)
INSERT INTO schedules (route_id, departure_time)
SELECT r.id, slots.departure_time
FROM routes r
JOIN operators op ON op.id = r.operator_id
JOIN ports origin ON origin.id = r.origin_port_id
JOIN ports destination ON destination.id = r.destination_port_id
CROSS JOIN (
    SELECT '06:00:00' AS departure_time UNION ALL
    SELECT '06:30:00' UNION ALL SELECT '07:00:00' UNION ALL SELECT '07:30:00' UNION ALL
    SELECT '08:00:00' UNION ALL SELECT '08:30:00' UNION ALL SELECT '09:00:00' UNION ALL
    SELECT '09:30:00' UNION ALL SELECT '10:00:00' UNION ALL SELECT '10:30:00' UNION ALL
    SELECT '11:00:00' UNION ALL SELECT '11:30:00' UNION ALL SELECT '12:00:00' UNION ALL
    SELECT '12:30:00' UNION ALL SELECT '13:00:00' UNION ALL SELECT '13:30:00' UNION ALL
    SELECT '14:00:00' UNION ALL SELECT '14:30:00' UNION ALL SELECT '15:00:00' UNION ALL
    SELECT '15:30:00' UNION ALL SELECT '16:00:00' UNION ALL SELECT '16:30:00' UNION ALL
    SELECT '17:00:00' UNION ALL SELECT '17:30:00' UNION ALL SELECT '18:00:00' UNION ALL
    SELECT '18:30:00' UNION ALL SELECT '19:00:00' UNION ALL SELECT '19:30:00' UNION ALL
    SELECT '20:00:00' UNION ALL SELECT '20:30:00' UNION ALL SELECT '21:00:00' UNION ALL
    SELECT '21:30:00'
) AS slots
WHERE op.name IN ('Metro Ferry Inc.', 'Metro Ferry Inc')
  AND origin.name = 'Muelle Osmeña Wharf'
  AND origin.city = 'Lapu-Lapu City'
  AND destination.name = 'Cebu Pier 3'
  AND destination.city = 'Cebu City'
  AND NOT EXISTS (
      SELECT 1 FROM schedules existing
      WHERE existing.route_id = r.id
        AND existing.departure_time = slots.departure_time
  );

SELECT r.id AS route_id, op.name AS operator,
       origin.name AS origin, destination.name AS destination,
       r.base_fare, r.duration_hours, s.departure_time
FROM routes r
JOIN operators op ON op.id = r.operator_id
JOIN ports origin ON origin.id = r.origin_port_id
JOIN ports destination ON destination.id = r.destination_port_id
LEFT JOIN schedules s ON s.route_id = r.id
WHERE origin.name = 'Muelle Osmeña Wharf'
  AND destination.name = 'Cebu Pier 3'
  AND op.name IN ('Metro Ferry Inc.', 'Metro Ferry Inc')
ORDER BY s.departure_time;
