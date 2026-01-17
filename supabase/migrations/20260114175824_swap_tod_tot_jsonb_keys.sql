/*
  # Swap TOD and TOT Keys in JSONB Columns

  1. Problem
    - The TOD and TOT keys within JSONB rating columns contain swapped data
    - TOD key currently contains Time-on-Time decimal factors (should be Time-on-Distance seconds per mile)
    - TOT key currently contains Time-on-Distance seconds per mile (should be Time-on-Time decimal factors)

  2. Solution
    - Swap the TOD and TOT keys within each JSONB rating column in the boats table:
      - standard_single_wind_spin
      - standard_single_wind_nonspin
      - standard_5winds_spin
      - standard_5winds_nonspin
      - legacy_4winds_spin
      - legacy_4winds_nonspin

  3. Impact
    - After this swap, ToT formulas will correctly use decimal factors from TOT key
    - After this swap, ToD formulas will correctly use seconds-per-mile ratings from TOD key
    - This fixes negative corrected times and incorrect ToT calculations
*/

-- Swap TOD and TOT keys in standard_single_wind_spin
UPDATE boats
SET standard_single_wind_spin = jsonb_build_object(
  'TOD', standard_single_wind_spin->'TOT',
  'TOT', standard_single_wind_spin->'TOD'
)
WHERE standard_single_wind_spin IS NOT NULL 
  AND standard_single_wind_spin != '{}'::jsonb;

-- Swap TOD and TOT keys in standard_single_wind_nonspin
UPDATE boats
SET standard_single_wind_nonspin = jsonb_build_object(
  'TOD', standard_single_wind_nonspin->'TOT',
  'TOT', standard_single_wind_nonspin->'TOD'
)
WHERE standard_single_wind_nonspin IS NOT NULL 
  AND standard_single_wind_nonspin != '{}'::jsonb;

-- Swap TOD and TOT keys in standard_5winds_spin
UPDATE boats
SET standard_5winds_spin = jsonb_build_object(
  'TOD', standard_5winds_spin->'TOT',
  'TOT', standard_5winds_spin->'TOD'
)
WHERE standard_5winds_spin IS NOT NULL 
  AND standard_5winds_spin != '{}'::jsonb;

-- Swap TOD and TOT keys in standard_5winds_nonspin
UPDATE boats
SET standard_5winds_nonspin = jsonb_build_object(
  'TOD', standard_5winds_nonspin->'TOT',
  'TOT', standard_5winds_nonspin->'TOD'
)
WHERE standard_5winds_nonspin IS NOT NULL 
  AND standard_5winds_nonspin != '{}'::jsonb;

-- Swap TOD and TOT keys in legacy_4winds_spin
UPDATE boats
SET legacy_4winds_spin = jsonb_build_object(
  'TOD', legacy_4winds_spin->'TOT',
  'TOT', legacy_4winds_spin->'TOD'
)
WHERE legacy_4winds_spin IS NOT NULL 
  AND legacy_4winds_spin != '{}'::jsonb;

-- Swap TOD and TOT keys in legacy_4winds_nonspin
UPDATE boats
SET legacy_4winds_nonspin = jsonb_build_object(
  'TOD', legacy_4winds_nonspin->'TOT',
  'TOT', legacy_4winds_nonspin->'TOD'
)
WHERE legacy_4winds_nonspin IS NOT NULL 
  AND legacy_4winds_nonspin != '{}'::jsonb;
