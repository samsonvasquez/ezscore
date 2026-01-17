/*
  # Fix Swapped TOD/TOT Ratings in Certificates

  1. Problem
    - The PDF parser was incorrectly swapping TOD and TOT values
    - TOD ratings (integers like 683) were stored in TOT fields
    - TOT ratings (decimals like 0.6680) were stored in TOD fields
    - This caused ToD calculations to use wrong ratings (decimals instead of integers)

  2. Solution
    - Swap TOD and TOT values in all certificate data structures:
      - standard_5winds_spin
      - standard_5winds_nonspin
      - legacy_4winds_spin
      - legacy_4winds_nonspin
      - standard_single_wind_spin
      - standard_single_wind_nonspin

  3. Impact
    - All boats with certificate data will have corrected ratings
    - Races will need to be rescored to use the corrected values
*/

-- Function to swap TOD and TOT in multi-wind JSONB structure
CREATE OR REPLACE FUNCTION swap_tod_tot_multiwind(data JSONB)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  result JSONB := '{"TOD": {}, "TOT": {}}'::jsonb;
BEGIN
  IF data IS NULL THEN
    RETURN NULL;
  END IF;

  -- Swap: new TOD gets old TOT, new TOT gets old TOD
  result := jsonb_build_object(
    'TOD', COALESCE(data->'TOT', '{}'::jsonb),
    'TOT', COALESCE(data->'TOD', '{}'::jsonb)
  );

  RETURN result;
END;
$$;

-- Function to swap TOD and TOT in single-wind JSONB structure
CREATE OR REPLACE FUNCTION swap_tod_tot_singlewind(data JSONB)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  result JSONB := '{}'::jsonb;
  course_type TEXT;
  old_tot NUMERIC;
  old_tod NUMERIC;
BEGIN
  IF data IS NULL THEN
    RETURN NULL;
  END IF;

  -- Iterate through each course type and swap TOD/TOT values
  FOR course_type IN
    SELECT jsonb_object_keys(data->'TOT')
  LOOP
    old_tot := (data->'TOT'->>course_type)::numeric;
    old_tod := (data->'TOD'->>course_type)::numeric;

    result := jsonb_set(
      result,
      ARRAY['TOD', course_type],
      to_jsonb(old_tot)
    );
    result := jsonb_set(
      result,
      ARRAY['TOT', course_type],
      to_jsonb(old_tod)
    );
  END LOOP;

  -- If result is empty, try the other way (in case only one exists)
  IF result = '{}'::jsonb THEN
    result := jsonb_build_object(
      'TOD', COALESCE(data->'TOT', '{}'::jsonb),
      'TOT', COALESCE(data->'TOD', '{}'::jsonb)
    );
  END IF;

  RETURN result;
END;
$$;

-- Update all boats to swap TOD and TOT values
UPDATE boats
SET
  standard_5winds_spin = swap_tod_tot_multiwind(standard_5winds_spin),
  standard_5winds_nonspin = swap_tod_tot_multiwind(standard_5winds_nonspin),
  legacy_4winds_spin = swap_tod_tot_multiwind(legacy_4winds_spin),
  legacy_4winds_nonspin = swap_tod_tot_multiwind(legacy_4winds_nonspin),
  standard_single_wind_spin = swap_tod_tot_singlewind(standard_single_wind_spin),
  standard_single_wind_nonspin = swap_tod_tot_singlewind(standard_single_wind_nonspin)
WHERE
  standard_5winds_spin IS NOT NULL
  OR standard_5winds_nonspin IS NOT NULL
  OR legacy_4winds_spin IS NOT NULL
  OR legacy_4winds_nonspin IS NOT NULL
  OR standard_single_wind_spin IS NOT NULL
  OR standard_single_wind_nonspin IS NOT NULL;

-- Drop the helper functions
DROP FUNCTION IF EXISTS swap_tod_tot_multiwind(JSONB);
DROP FUNCTION IF EXISTS swap_tod_tot_singlewind(JSONB);
