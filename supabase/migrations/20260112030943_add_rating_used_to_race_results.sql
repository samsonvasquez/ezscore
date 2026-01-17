/*
  # Add rating_used column to race_results

  1. Changes
    - Adds `rating_used` column to `race_results` table
    - This column stores the actual rating value used to calculate the corrected time
    - Allows users to see exactly what rating was applied for each scoring method

  2. Notes
    - The rating_used is stored as text to accommodate different rating formats
      (ToT ratios like 1.0234, ToD seconds like 123.5, PHRF values like 150)
    - Existing results will have NULL rating_used until re-scored
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_results' AND column_name = 'rating_used'
  ) THEN
    ALTER TABLE race_results ADD COLUMN rating_used text;
  END IF;
END $$;