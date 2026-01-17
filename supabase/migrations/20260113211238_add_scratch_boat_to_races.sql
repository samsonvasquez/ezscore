/*
  # Add scratch boat ID to races

  1. Changes
    - Add `scratch_boat_id` column to races table to track the scratch boat for PCS scoring
    - The scratch boat is the fastest rated boat in the race for PCS handicapping

  2. Security
    - No changes to RLS policies
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'races' AND column_name = 'scratch_boat_id'
  ) THEN
    ALTER TABLE races ADD COLUMN scratch_boat_id uuid REFERENCES boats(id) ON DELETE SET NULL;
  END IF;
END $$;