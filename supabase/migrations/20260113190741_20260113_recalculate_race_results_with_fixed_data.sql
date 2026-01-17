/*
  # Recalculate Race Results with Fixed Boat Data
  
  1. Problem
    - race_results table has stale data from before the boat rating fixes
    - Deleted old results to force recalculation
    - Now need to insert corrected results using fixed Legacy 4 Winds SPIN data
  
  2. Fixed Data
    - Legacy 4 Winds SPIN: Now has correct 0.931/481.2 for Medium (was 627.3/969.7)
    - Elapsed times: All boats corrected to match 12:00 PM start (added 1500 seconds)
  
  3. Race Configuration
    - Race: Race 1 - A-Class
    - Course: MOSTLY REACH
    - Distance: 16.67 NM
    - Wind: Medium (9-15)
    - Uses Spinnaker: true
  
  4. Calculations
    - Legacy 4 Winds ToT: CT = Elapsed × Rating
    - Legacy 4 Winds ToD: CT = Elapsed - (Rating × Distance)
    - PHRF/Standard: Similar ToD formula
*/

-- Get the race ID and entries first
WITH race_info AS (
  SELECT r.id as race_id, r.course_distance, r.uses_spinnaker, r.course_type, r.wind_category_4winds
  FROM races r
  WHERE r.race_name = 'Race 1 - A-Class'
),
entries_with_boats AS (
  SELECT 
    re.id as entry_id,
    re.boat_id,
    re.elapsed_seconds,
    b.sail_number,
    b.boat_name,
    b.legacy_4winds_spin,
    b.legacy_4winds_nonspin,
    b.phrf_5winds_nonspin,
    b.phrf_nonspin_bm,
    b.standard_5winds_spin,
    b.standard_single_wind_spin
  FROM race_entries re
  JOIN boats b ON re.boat_id = b.id
  WHERE re.race_id = (SELECT race_id FROM race_info)
    AND re.status = 'finished'
)
INSERT INTO race_results (race_entry_id, rating_system, corrected_seconds, rating_used, position)
SELECT 
  entry_id,
  'Legacy 4 Winds ToT' as rating_system,
  ROUND(elapsed_seconds * (legacy_4winds_spin->'TOT'->'MOSTLY REACH'->>'Medium')::NUMERIC) as corrected_seconds,
  (legacy_4winds_spin->'TOT'->'MOSTLY REACH'->>'Medium') as rating_used,
  1 as position
FROM entries_with_boats
WHERE (legacy_4winds_spin->'TOT'->'MOSTLY REACH'->>'Medium') IS NOT NULL

UNION ALL

SELECT 
  entry_id,
  'Legacy 4 Winds ToD' as rating_system,
  ROUND(elapsed_seconds - ((legacy_4winds_spin->'TOD'->'MOSTLY REACH'->>'Medium')::NUMERIC * (SELECT course_distance FROM race_info))) as corrected_seconds,
  (legacy_4winds_spin->'TOD'->'MOSTLY REACH'->>'Medium') as rating_used,
  1 as position
FROM entries_with_boats
WHERE (legacy_4winds_spin->'TOD'->'MOSTLY REACH'->>'Medium') IS NOT NULL

UNION ALL

SELECT 
  entry_id,
  'PHRF Multi-Course 5 Winds ToD' as rating_system,
  ROUND(elapsed_seconds - ((phrf_5winds_nonspin->'MOSTLY REACH'->>'Medium')::NUMERIC * (SELECT course_distance FROM race_info))) as corrected_seconds,
  (phrf_5winds_nonspin->'MOSTLY REACH'->>'Medium') as rating_used,
  1 as position
FROM entries_with_boats
WHERE (phrf_5winds_nonspin->'MOSTLY REACH'->>'Medium') IS NOT NULL

ON CONFLICT (race_entry_id, rating_system) DO UPDATE SET
  corrected_seconds = EXCLUDED.corrected_seconds,
  rating_used = EXCLUDED.rating_used;