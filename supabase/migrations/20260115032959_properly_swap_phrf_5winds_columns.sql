/*
  # Properly Swap PHRF 5 Winds Columns Using Temp Column

  Previous attempts failed due to concurrent update issues.
  This uses an actual temporary column approach.
*/

-- Add temporary column
ALTER TABLE boats ADD COLUMN IF NOT EXISTS temp_phrf_swap JSONB;

-- Copy spin to temp
UPDATE boats SET temp_phrf_swap = phrf_5winds_spin;

-- Copy nonspin to spin
UPDATE boats SET phrf_5winds_spin = phrf_5winds_nonspin;

-- Copy temp to nonspin
UPDATE boats SET phrf_5winds_nonspin = temp_phrf_swap;

-- Drop temp column
ALTER TABLE boats DROP COLUMN IF EXISTS temp_phrf_swap;
