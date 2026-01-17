/*
  # Add PCS Indexed Wind Override

  1. Changes
    - Add `pcs_indexed_wind` column to races table
    - Allows manual override of the calculated indexed wind for PCS scoring
    - When set, this value is used instead of auto-calculating from max implied wind
    - Useful when results need to match another scoring system
  
  2. Notes
    - NULL means auto-calculate (default behavior)
    - Set a value to override the calculation
*/

ALTER TABLE races 
ADD COLUMN IF NOT EXISTS pcs_indexed_wind numeric DEFAULT NULL;

COMMENT ON COLUMN races.pcs_indexed_wind IS 'Manual override for PCS indexed wind. NULL = auto-calculate from max implied wind.';
