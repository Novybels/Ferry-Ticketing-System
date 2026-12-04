-- ============================================================
-- Add five extra bookable sample trips for every port
-- Apply once to the existing ferry_system database.
--
-- IMPORTANT:
-- These are TEST / DEMONSTRATION routes only. They are not claims
-- that these ferry services, fares, durations, or departure times
-- are published or operated by real ferry companies.
--
-- Existing routes and their schedules are left unchanged.
-- No origin -> destination pair already present in routes is reused.
-- Re-running this migration does not add more than five demo routes
-- per origin port.
-- ============================================================

USE ferry_system;

-- Add a clearly named sample operator for the demonstration routes.
INSERT INTO operators (name, type, website)
SELECT 'Sail Visayas Demo Ferries', 'mixed', NULL
WHERE NOT EXISTS (
    SELECT 1
    FROM operators
    WHERE name = 'Sail Visayas Demo Ferries'
);

-- Add up to five new destination pairs from every origin port.
-- Existing origin/destination pairs are skipped even if a different
-- operator already serves them. If there are already some demo routes
-- for an origin, only the remaining number up to five is inserted.
INSERT INTO routes (
    operator_id,
    origin_port_id,
    destination_port_id,
    base_fare,
    duration_hours
)
SELECT
    demo_operator.id,
    origin.id,
    destination.id,
    180.00 + (MOD(origin.id * 7 + destination.id * 3, 9) * 55.00),
    1.0 + (MOD(origin.id + destination.id, 8) * 0.5)
FROM operators AS demo_operator
CROSS JOIN ports AS origin
JOIN ports AS destination
    ON destination.id <> origin.id
WHERE demo_operator.name = 'Sail Visayas Demo Ferries'
  AND NOT EXISTS (
      SELECT 1
      FROM routes AS already_served
      WHERE already_served.origin_port_id = origin.id
        AND already_served.destination_port_id = destination.id
  )
  AND (
      SELECT COUNT(*)
      FROM ports AS earlier_destination
      WHERE earlier_destination.id <> origin.id
        AND earlier_destination.id < destination.id
        AND NOT EXISTS (
            SELECT 1
            FROM routes AS earlier_route
            WHERE earlier_route.origin_port_id = origin.id
              AND earlier_route.destination_port_id = earlier_destination.id
        )
  ) < GREATEST(
      0,
      5 - (
          SELECT COUNT(*)
          FROM routes AS existing_demo_route
          WHERE existing_demo_route.operator_id = demo_operator.id
            AND existing_demo_route.origin_port_id = origin.id
      )
  );

-- Give each newly added demo route one sample departure time.
-- The times are generated for test coverage and are NOT official schedules.
INSERT INTO schedules (route_id, departure_time)
SELECT
    demo_route.id,
    MAKETIME(
        6 + MOD(demo_route.origin_port_id + demo_route.destination_port_id, 13),
        MOD(demo_route.origin_port_id * 3 + demo_route.destination_port_id, 12) * 5,
        0
    )
FROM routes AS demo_route
JOIN operators AS demo_operator
    ON demo_operator.id = demo_route.operator_id
WHERE demo_operator.name = 'Sail Visayas Demo Ferries'
  AND NOT EXISTS (
      SELECT 1
      FROM schedules AS existing_schedule
      WHERE existing_schedule.route_id = demo_route.id
  );

-- Verification: every origin should have five sample trips unless
-- fewer than five unused destinations are available in the database.
SELECT
    origin.id AS origin_port_id,
    origin.name AS origin_port,
    COUNT(demo_route.id) AS added_demo_trips
FROM ports AS origin
LEFT JOIN routes AS demo_route
    ON demo_route.origin_port_id = origin.id
LEFT JOIN operators AS demo_operator
    ON demo_operator.id = demo_route.operator_id
   AND demo_operator.name = 'Sail Visayas Demo Ferries'
GROUP BY origin.id, origin.name
ORDER BY origin.name;
