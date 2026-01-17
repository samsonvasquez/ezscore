/*
  # Add Series Point Adjustments

  1. New Tables
    - `series_point_adjustments`
      - `id` (uuid, primary key)
      - `created_at` (timestamptz) - When the adjustment was made
      - `regatta_id` (uuid) - References the regatta/series
      - `boat_id` (uuid) - References the boat
      - `race_id` (uuid) - References the specific race
      - `rating_system` (text) - The rating system this adjustment applies to
      - `adjustment_type` (text) - Either 'multiplier' or 'override'
      - `adjustment_value` (numeric) - The multiplier (e.g., 0.5) or the new point value
      - `original_points` (numeric) - The original points before adjustment
      - `adjusted_points` (numeric) - The final points after adjustment
      - `reason` (text) - Explanation for the adjustment (e.g., 'Redress', 'Penalty')
      - `adjusted_by` (text) - Who made the adjustment

  2. Security
    - Enable RLS on `series_point_adjustments` table
    - Add policies for anonymous users to read and manage adjustments

  3. Indexes
    - Add index on regatta_id, boat_id, race_id, rating_system for fast lookups
*/

CREATE TABLE IF NOT EXISTS series_point_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  
  regatta_id uuid REFERENCES regattas(id) ON DELETE CASCADE NOT NULL,
  boat_id uuid REFERENCES boats(id) ON DELETE CASCADE NOT NULL,
  race_id uuid REFERENCES races(id) ON DELETE CASCADE NOT NULL,
  rating_system text NOT NULL,
  
  adjustment_type text NOT NULL CHECK (adjustment_type IN ('multiplier', 'override')),
  adjustment_value numeric(10,2) NOT NULL,
  original_points numeric(10,2),
  adjusted_points numeric(10,2),
  reason text DEFAULT '',
  adjusted_by text DEFAULT 'race_committee',
  
  CONSTRAINT unique_adjustment UNIQUE(regatta_id, boat_id, race_id, rating_system)
);

CREATE INDEX IF NOT EXISTS idx_adjustments_lookup 
  ON series_point_adjustments(regatta_id, boat_id, race_id, rating_system);

ALTER TABLE series_point_adjustments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous read access to adjustments"
  ON series_point_adjustments
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous insert adjustments"
  ON series_point_adjustments
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anonymous update adjustments"
  ON series_point_adjustments
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anonymous delete adjustments"
  ON series_point_adjustments
  FOR DELETE
  TO anon
  USING (true);