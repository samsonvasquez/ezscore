/*
  # Swap PHRF 5 Winds Spinnaker and Non-Spinnaker Columns

  1. Problem
    - The phrf_5winds_spin and phrf_5winds_nonspin columns contain swapped data
    - phrf_5winds_spin currently contains non-spinnaker ratings (higher values)
    - phrf_5winds_nonspin currently contains spinnaker ratings (lower values)
    - Example: Viper 640 shows 415.2 in spin column but should be 199.4

  2. Solution
    - Swap the entire contents of phrf_5winds_spin and phrf_5winds_nonspin columns

  3. Impact
    - After this swap, PHRF Multi-Course 5 Winds ToD will use correct ratings
    - Spinnaker races will use actual spinnaker ratings (lower/faster)
    - Non-spinnaker races will use actual non-spinnaker ratings (higher/slower)
*/

-- Swap phrf_5winds_spin and phrf_5winds_nonspin
UPDATE boats
SET 
  phrf_5winds_spin = phrf_5winds_nonspin,
  phrf_5winds_nonspin = phrf_5winds_spin
WHERE phrf_5winds_spin IS NOT NULL 
  OR phrf_5winds_nonspin IS NOT NULL;
