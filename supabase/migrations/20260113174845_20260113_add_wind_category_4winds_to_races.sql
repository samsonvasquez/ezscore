/*
  # Add 4-Wind Category Column to Races

  1. New Columns
    - `wind_category_4winds` (text) - Wind category for Legacy 4 Winds ratings
    
  2. Changes
    - Allows separate wind category selection for 4-wind and 5-wind rating systems
    - Maintains backward compatibility with existing wind_category field
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'races' AND column_name = 'wind_category_4winds'
  ) THEN
    ALTER TABLE races ADD COLUMN wind_category_4winds text;
  END IF;
END $$;
