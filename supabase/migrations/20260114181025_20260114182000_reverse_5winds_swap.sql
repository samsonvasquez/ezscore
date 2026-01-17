/*
  # Reverse the 5 Winds TOD/TOT swap

  ## Problem
  The previous migration (20260114181500) swapped TOD and TOT keys in 5 winds data,
  but this approach was incorrect. The issue is that:
  
  1. Legacy 4 Winds code reads BACKWARDS (ToT from TOD key, ToD from TOT key)
  2. Standard 5 Winds code reads NORMALLY (ToT from TOT key, ToD from TOD key)
  
  The data was originally set up for Legacy systems, so swapping broke the Standard systems
  without fixing the underlying issue.

  ## Solution
  Reverse the swap to restore the original data structure, then we need a different approach
  to fix the Standard 5 Winds systems (likely a code fix, not a data fix).

  ## Changes
  Swap the keys back to their original positions
*/

-- Reverse the swap in standard_5winds_spin
UPDATE boats
SET standard_5winds_spin = jsonb_build_object(
  'TOD', standard_5winds_spin->'TOT',
  'TOT', standard_5winds_spin->'TOD'
)
WHERE standard_5winds_spin IS NOT NULL
  AND standard_5winds_spin != '{}'::jsonb
  AND standard_5winds_spin ? 'TOD'
  AND standard_5winds_spin ? 'TOT';

-- Reverse the swap in standard_5winds_nonspin
UPDATE boats
SET standard_5winds_nonspin = jsonb_build_object(
  'TOD', standard_5winds_nonspin->'TOT',
  'TOT', standard_5winds_nonspin->'TOD'
)
WHERE standard_5winds_nonspin IS NOT NULL
  AND standard_5winds_nonspin != '{}'::jsonb
  AND standard_5winds_nonspin ? 'TOD'
  AND standard_5winds_nonspin ? 'TOT';
