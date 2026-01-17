/*
  # Allow Anonymous Boat Management
  
  1. Purpose
    - Enable anonymous users to manage boats (insert, update, delete)
    - This allows race committees to use the app without requiring authentication
    
  2. Changes
    - Add INSERT policy for anonymous users on boats table
    - Add UPDATE policy for anonymous users on boats table
    - Add DELETE policy for anonymous users on boats table
    - Add INSERT policy for anonymous users on boat_edits table
    - Add similar policies for regattas, races, race_entries, race_results, and series_results
    
  3. Security Notes
    - This is appropriate for a racing application where public access is expected
    - Future enhancement could add authentication for specific organizations
*/

-- Boats table - allow anonymous users to manage boats
CREATE POLICY "Anonymous users can insert boats"
  ON boats FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can update boats"
  ON boats FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete boats"
  ON boats FOR DELETE
  TO anon
  USING (true);

-- Regattas table - allow anonymous users to manage regattas
CREATE POLICY "Anonymous users can insert regattas"
  ON regattas FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can update regattas"
  ON regattas FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete regattas"
  ON regattas FOR DELETE
  TO anon
  USING (true);

-- Races table - allow anonymous users to manage races
CREATE POLICY "Anonymous users can insert races"
  ON races FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can update races"
  ON races FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete races"
  ON races FOR DELETE
  TO anon
  USING (true);

-- Race entries table - allow anonymous users to manage race entries
CREATE POLICY "Anonymous users can insert race_entries"
  ON race_entries FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can update race_entries"
  ON race_entries FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete race_entries"
  ON race_entries FOR DELETE
  TO anon
  USING (true);

-- Race results table - allow anonymous users to manage race results
CREATE POLICY "Anonymous users can insert race_results"
  ON race_results FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete race_results"
  ON race_results FOR DELETE
  TO anon
  USING (true);

-- Series results table - allow anonymous users to manage series results
CREATE POLICY "Anonymous users can insert series_results"
  ON series_results FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anonymous users can update series_results"
  ON series_results FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anonymous users can delete series_results"
  ON series_results FOR DELETE
  TO anon
  USING (true);

-- Boat edits table - allow anonymous users to track boat edits
CREATE POLICY "Anonymous users can insert boat_edits"
  ON boat_edits FOR INSERT
  TO anon
  WITH CHECK (true);