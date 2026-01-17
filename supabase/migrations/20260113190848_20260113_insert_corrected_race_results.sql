/*
  # Insert Corrected Race Results
  
  Using fixed boat data with correct Legacy 4 Winds SPIN ratings
  - All boats: Correct MOSTLY REACH Medium values
  - Elapsed times: All corrected to match 12:00 PM start
*/

WITH race_info AS (
  SELECT r.id as race_id, r.course_distance
  FROM races r
  WHERE r.race_name = 'Race 1 - A-Class'
),
boat_ratings AS (
  SELECT 
    re.id as entry_id,
    re.elapsed_seconds,
    b.sail_number,
    b.boat_name,
    (b.legacy_4winds_spin->'TOT'->'MOSTLY REACH'->>'Medium')::NUMERIC as tot_medium_spin,
    (b.legacy_4winds_spin->'TOD'->'MOSTLY REACH'->>'Medium')::NUMERIC as tod_medium_spin,
    (b.phrf_5winds_nonspin->'MOSTLY REACH'->>'Medium')::NUMERIC as phrf_medium,
    (SELECT course_distance FROM race_info) as distance
  FROM race_entries re
  JOIN boats b ON re.boat_id = b.id
  WHERE re.race_id = (SELECT race_id FROM race_info)
    AND re.status = 'finished'
    AND re.elapsed_seconds IS NOT NULL
)
INSERT INTO race_results (race_entry_id, rating_system, corrected_seconds, rating_used, position)
SELECT 
  entry_id,
  'Legacy 4 Winds ToT',
  ROUND(elapsed_seconds * tot_medium_spin),
  tot_medium_spin::TEXT,
  1
FROM boat_ratings
WHERE tot_medium_spin IS NOT NULL

UNION ALL

SELECT 
  entry_id,
  'Legacy 4 Winds ToD',
  ROUND(elapsed_seconds - (tod_medium_spin * distance)),
  tod_medium_spin::TEXT,
  1
FROM boat_ratings
WHERE tod_medium_spin IS NOT NULL

UNION ALL

SELECT 
  entry_id,
  'PHRF Multi-Course 5 Winds ToD',
  ROUND(elapsed_seconds - (phrf_medium * distance)),
  phrf_medium::TEXT,
  1
FROM boat_ratings
WHERE phrf_medium IS NOT NULL

ON CONFLICT (race_entry_id, rating_system) DO UPDATE SET
  corrected_seconds = EXCLUDED.corrected_seconds,
  rating_used = EXCLUDED.rating_used;