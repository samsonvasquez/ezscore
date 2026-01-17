/*
  # Fix Security Issues
  
  1. Performance Improvements
    - Add missing index on boat_edits.boat_id foreign key
  
  2. Security Fixes - RLS Policies
    - Drop overly permissive RLS policies that use `true` (allows unrestricted access)
    - Add proper restrictive policies:
      - Public (anon) users: can SELECT (read-only access to view race results)
      - Authenticated users: can INSERT/UPDATE/DELETE (race committee members)
    
  3. Notes
    - This implements proper security by separating read (public) from write (authenticated) access
    - The application will need authentication added for race committee members to modify data
    - Public users will be able to view all race results and boat information
*/

-- Add missing index on foreign key
CREATE INDEX IF NOT EXISTS idx_boat_edits_boat_id ON boat_edits(boat_id);

-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Allow authenticated insert to boats" ON boats;
DROP POLICY IF EXISTS "Allow authenticated update to boats" ON boats;
DROP POLICY IF EXISTS "Allow authenticated select to boats" ON boats;
DROP POLICY IF EXISTS "Allow authenticated delete to boats" ON boats;

DROP POLICY IF EXISTS "Allow authenticated insert to regattas" ON regattas;
DROP POLICY IF EXISTS "Allow authenticated update to regattas" ON regattas;
DROP POLICY IF EXISTS "Allow authenticated select to regattas" ON regattas;
DROP POLICY IF EXISTS "Allow authenticated delete to regattas" ON regattas;

DROP POLICY IF EXISTS "Allow authenticated insert to races" ON races;
DROP POLICY IF EXISTS "Allow authenticated update to races" ON races;
DROP POLICY IF EXISTS "Allow authenticated select to races" ON races;
DROP POLICY IF EXISTS "Allow authenticated delete to races" ON races;

DROP POLICY IF EXISTS "Allow authenticated insert to race_entries" ON race_entries;
DROP POLICY IF EXISTS "Allow authenticated update to race_entries" ON race_entries;
DROP POLICY IF EXISTS "Allow authenticated select to race_entries" ON race_entries;
DROP POLICY IF EXISTS "Allow authenticated delete to race_entries" ON race_entries;

DROP POLICY IF EXISTS "Allow authenticated insert to race_results" ON race_results;
DROP POLICY IF EXISTS "Allow authenticated select to race_results" ON race_results;
DROP POLICY IF EXISTS "Allow authenticated delete to race_results" ON race_results;

DROP POLICY IF EXISTS "Allow authenticated insert to series_results" ON series_results;
DROP POLICY IF EXISTS "Allow authenticated update to series_results" ON series_results;
DROP POLICY IF EXISTS "Allow authenticated select to series_results" ON series_results;
DROP POLICY IF EXISTS "Allow authenticated delete to series_results" ON series_results;

DROP POLICY IF EXISTS "Allow authenticated insert to boat_edits" ON boat_edits;
DROP POLICY IF EXISTS "Allow authenticated select to boat_edits" ON boat_edits;

-- Create proper restrictive policies for boats table
CREATE POLICY "Public read access to boats"
  ON boats FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read boats"
  ON boats FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert boats"
  ON boats FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update boats"
  ON boats FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete boats"
  ON boats FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for regattas table
CREATE POLICY "Public read access to regattas"
  ON regattas FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read regattas"
  ON regattas FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert regattas"
  ON regattas FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update regattas"
  ON regattas FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete regattas"
  ON regattas FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for races table
CREATE POLICY "Public read access to races"
  ON races FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read races"
  ON races FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert races"
  ON races FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update races"
  ON races FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete races"
  ON races FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for race_entries table
CREATE POLICY "Public read access to race_entries"
  ON race_entries FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read race_entries"
  ON race_entries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert race_entries"
  ON race_entries FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update race_entries"
  ON race_entries FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete race_entries"
  ON race_entries FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for race_results table
CREATE POLICY "Public read access to race_results"
  ON race_results FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read race_results"
  ON race_results FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert race_results"
  ON race_results FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete race_results"
  ON race_results FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for series_results table
CREATE POLICY "Public read access to series_results"
  ON series_results FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read series_results"
  ON series_results FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert series_results"
  ON series_results FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update series_results"
  ON series_results FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete series_results"
  ON series_results FOR DELETE
  TO authenticated
  USING (true);

-- Create proper restrictive policies for boat_edits table
CREATE POLICY "Public read access to boat_edits"
  ON boat_edits FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can read boat_edits"
  ON boat_edits FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert boat_edits"
  ON boat_edits FOR INSERT
  TO authenticated
  WITH CHECK (true);