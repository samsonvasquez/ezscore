/*
  # Fix All Rating Data Swaps

  This migration corrects two critical data corruption issues:
  
  1. **Standard 5 Winds ToT/ToD Swap**
     - The TOT and TOD keys are swapped in both spin and nonspin JSONB columns
     - TOT should contain Time-on-Time multipliers (~0.5-0.9)
     - TOD should contain Time-on-Distance sec/mile values (~500-2000)
  
  2. **PHRF 5 Winds Spin/Non-Spin Swap**
     - The phrf_5winds_spin and phrf_5winds_nonspin columns contain swapped data
     - Spin ratings should be lower than non-spin ratings
  
  3. **Security**
     - No RLS changes needed - this is a data fix only
*/

-- Fix standard_5winds_spin: swap TOT and TOD
UPDATE boats
SET standard_5winds_spin = jsonb_build_object(
  'TOT', standard_5winds_spin->'TOD',
  'TOD', standard_5winds_spin->'TOT'
)
WHERE standard_5winds_spin IS NOT NULL
  AND standard_5winds_spin ? 'TOT'
  AND standard_5winds_spin ? 'TOD';

-- Fix standard_5winds_nonspin: swap TOT and TOD  
UPDATE boats
SET standard_5winds_nonspin = jsonb_build_object(
  'TOT', standard_5winds_nonspin->'TOD',
  'TOD', standard_5winds_nonspin->'TOT'
)
WHERE standard_5winds_nonspin IS NOT NULL
  AND standard_5winds_nonspin ? 'TOT'
  AND standard_5winds_nonspin ? 'TOD';

-- Fix PHRF 5 winds: swap spin and nonspin columns
UPDATE boats
SET 
  phrf_5winds_spin = phrf_5winds_nonspin,
  phrf_5winds_nonspin = phrf_5winds_spin
WHERE phrf_5winds_spin IS NOT NULL
  OR phrf_5winds_nonspin IS NOT NULL;
