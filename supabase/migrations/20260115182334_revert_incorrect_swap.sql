/*
  # Revert Incorrect Swap Migration

  The previous migration swapped data incorrectly. This reverts it
  so we can re-upload certificates with the fixed PDF parser.
  
  1. **Changes**
     - Swap back the TOT/TOD in standard_5winds (undo previous swap)
     - Swap back the spin/nonspin in phrf_5winds (undo previous swap)
  
  2. **Notes**
     - After this, certificates must be re-uploaded with the fixed parser
*/

-- Revert standard_5winds_spin swap
UPDATE boats
SET standard_5winds_spin = jsonb_build_object(
  'TOT', standard_5winds_spin->'TOD',
  'TOD', standard_5winds_spin->'TOT'
)
WHERE standard_5winds_spin IS NOT NULL
  AND standard_5winds_spin ? 'TOT'
  AND standard_5winds_spin ? 'TOD';

-- Revert standard_5winds_nonspin swap
UPDATE boats
SET standard_5winds_nonspin = jsonb_build_object(
  'TOT', standard_5winds_nonspin->'TOD',
  'TOD', standard_5winds_nonspin->'TOT'
)
WHERE standard_5winds_nonspin IS NOT NULL
  AND standard_5winds_nonspin ? 'TOT'
  AND standard_5winds_nonspin ? 'TOD';

-- Revert PHRF 5 winds swap
UPDATE boats
SET 
  phrf_5winds_spin = phrf_5winds_nonspin,
  phrf_5winds_nonspin = phrf_5winds_spin
WHERE phrf_5winds_spin IS NOT NULL
  OR phrf_5winds_nonspin IS NOT NULL;
