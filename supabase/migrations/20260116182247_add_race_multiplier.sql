/*
  # Add Race Multiplier for Series Scoring

  1. Changes
    - Add `points_multiplier` column to `races` table
      - Default value of 1.0 (no multiplier)
      - Used to apply a multiplier to all boats in a race (e.g., 1.5 for distance races)
      - Applied before individual boat adjustments
      - Affects all rating systems for the race

  2. Notes
    - This allows race committees to give extra weight to certain races
    - Common use case: Distance races get 1.5x multiplier
    - Example: Boat finishes 3rd (3 points) in a 1.5x race = 4.5 points
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'races' AND column_name = 'points_multiplier'
  ) THEN
    ALTER TABLE races ADD COLUMN points_multiplier numeric(10,2) DEFAULT 1.0 NOT NULL;
  END IF;
END $$;