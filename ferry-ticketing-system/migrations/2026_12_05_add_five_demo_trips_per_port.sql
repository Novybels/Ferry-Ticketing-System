-- ============================================================
-- Add five extra bookable sample trips for every origin port
-- Apply once to the existing ferry_system database.
--
-- IMPORTANT:
-- These are TEST / DEMONSTRATION routes only. They are not claims
-- that these ferry services, fares, durations, or departure times
-- are published or operated by real ferry companies.
--
-- Existing routes and schedules are left unchanged.
-- Existing origin -> destination pairs are never duplicated.
-- Re-running this migration does not add more than five demo routes
-- per origin port.
-- ============================================================

USE ferry_system;

-- Add a clearly named sample operator for the demonstration routes.
-- Create/find the clearly named demo operator that owns these test routes.
INSERT INTO operators (name, type, website)
INSERT INTO operators (name, type, website)
SELECT 'Sail Visayas Demo Ferries', 'mixed', NULL
WHERE NOT EXISTS (
    SELECT 1
    FROM operators
    WHERE name = 'Sail Visayas Demo Ferries'
);

-- Snapshot existing route pairs before inserting. Temporary snapshots
-- also avoid reading from the routes target table inside its own INSERT.
DROP TEMPORARY TABLE IF EXISTS sv_existing_route_pairs;
-- Temporary tables hold a snapshot for this run; they disappear when the database session ends.
CREATE TEMPORARY TABLE sv_existing_route_pairs AS
CREATE TEMPORARY TABLE sv_existing_route_pairs AS
SELECT origin_port_id, destination_port_id
FROM routes;

DROP TEMPORARY TABLE IF EXISTS sv_demo_route_counts;
CREATE TEMPORARY TABLE sv_demo_route_counts AS
SELECT operator_id, origin_port_id, COUNT(*) AS route_count
FROM routes
GROUP BY operator_id, origin_port_id;

-- Add up to five unused destination pairs for every origin port.
-- The lowest available destination IDs are picked in a stable order.
-- If a port already has some routes owned by the demo operator, only
-- the remaining number up to five is inserted.
-- Add unused origin/destination pairs until each origin has up to five demo routes.
INSERT INTO routes (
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
      FROM sv_existing_route_pairs AS already_served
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
            FROM sv_existing_route_pairs AS earlier_route
            WHERE earlier_route.origin_port_id = origin.id
              AND earlier_route.destination_port_id = earlier_destination.id
        )
  ) < GREATEST(
      0,
      5 - COALESCE((
          SELECT existing_demo.route_count
          FROM sv_demo_route_counts AS existing_demo
          WHERE existing_demo.operator_id = demo_operator.id
            AND existing_demo.origin_port_id = origin.id
      ), 0)
  );

-- Snapshot schedules before adding one sample departure per demo route.
DROP TEMPORARY TABLE IF EXISTS sv_existing_schedule_routes;
-- Remember which demo routes already have schedules before inserting additional sample departures.
CREATE TEMPORARY TABLE sv_existing_schedule_routes AS
CREATE TEMPORARY TABLE sv_existing_schedule_routes AS
SELECT DISTINCT route_id
FROM schedules;

-- Generated departure times are only for booking-flow testing and are
-- NOT official operator timetables.
-- Generate a sample departure for each newly inserted demo route; this is testing data only.
INSERT INTO schedules (route_id, departure_time)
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
      FROM sv_existing_schedule_routes AS existing_schedule
      WHERE existing_schedule.route_id = demo_route.id
  );

DROP TEMPORARY TABLE IF EXISTS sv_existing_route_pairs;
DROP TEMPORARY TABLE IF EXISTS sv_demo_route_counts;
DROP TEMPORARY TABLE IF EXISTS sv_existing_schedule_routes;

-- Verification: the count shows demo routes per origin port.
SELECT
    origin.id AS origin_port_id,
    origin.name AS origin_port,
    COUNT(CASE WHEN demo_operator.id IS NOT NULL THEN demo_route.id END) AS demo_trip_count
FROM ports AS origin
LEFT JOIN routes AS demo_route
    ON demo_route.origin_port_id = origin.id
LEFT JOIN operators AS demo_operator
    ON demo_operator.id = demo_route.operator_id
   AND demo_operator.name = 'Sail Visayas Demo Ferries'
GROUP BY origin.id, origin.name
ORDER BY origin.name;
