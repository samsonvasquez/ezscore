/*
  # Swap TOD and TOT keys in 5 Winds JSONB data

  ## Problem
  The standard_5winds_spin and standard_5winds_nonspin JSONB columns have their TOD and TOT keys swapped.
  - TOD (Time-on-Distance) should contain large integers like 483, 516, 598, 624 (seconds per mile)
  - TOT (Time-on-Time) should contain small decimals like 0.9, 1.0, 0.8 (multipliers)
  
  Currently, TOD contains TOT data and vice versa, causing incorrect race scoring calculations.

  ## Solution
  This migration swaps the TOD and TOT keys in the JSONB structure for both spinnaker and non-spinnaker 5 winds ratings.

  ## Changes
  1. For each boat, extract the current TOD and TOT data
  2. Swap them so TOD gets the old TOT values and TOT gets the old TOD values
  3. Update both standard_5winds_spin and standard_5winds_nonspin columns

  ## Safety
  - Uses IF EXISTS checks to ensure safe execution
  - Only affects boats that have 5 winds data
  - Preserves all nested course and wind category structure
*/

-- Swap TOD and TOT in standard_5winds_spin
UPDATE boats
SET standard_5winds_spin = jsonb_build_object(
  'TOD', standard_5winds_spin->'TOT',
  'TOT', standard_5winds_spin->'TOD'
)
WHERE standard_5winds_spin IS NOT NULL
  AND standard_5winds_spin != '{}'::jsonb
  AND standard_5winds_spin ? 'TOD'
  AND standard_5winds_spin ? 'TOT';

-- Swap TOD and TOT in standard_5winds_nonspin
UPDATE boats
SET standard_5winds_nonspin = jsonb_build_object(
  'TOD', standard_5winds_nonspin->'TOT',
  'TOT', standard_5winds_nonspin->'TOD'
)
WHERE standard_5winds_nonspin IS NOT NULL
  AND standard_5winds_nonspin != '{}'::jsonb
  AND standard_5winds_nonspin ? 'TOD'
  AND standard_5winds_nonspin ? 'TOT';
