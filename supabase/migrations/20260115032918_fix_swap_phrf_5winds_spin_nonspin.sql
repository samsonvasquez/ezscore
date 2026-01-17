/*
  # Fix PHRF 5 Winds Swap (Corrected)

  The previous migration had a logic error. This properly swaps the columns.
*/

-- Use a CTE to properly swap the values
WITH swapped_data AS (
  SELECT 
    id,
    phrf_5winds_spin as temp_spin,
    phrf_5winds_nonspin as temp_nonspin
  FROM boats
  WHERE phrf_5winds_spin IS NOT NULL 
    OR phrf_5winds_nonspin IS NOT NULL
)
UPDATE boats
SET 
  phrf_5winds_spin = swapped_data.temp_nonspin,
  phrf_5winds_nonspin = swapped_data.temp_spin
FROM swapped_data
WHERE boats.id = swapped_data.id;
