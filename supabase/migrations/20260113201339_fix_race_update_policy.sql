/*
  # Fix race update policy

  1. Changes
    - Remove regatta_id requirement from public race update policy
    - Allow updates to races regardless of regatta assignment
    - Keep USING (true) to allow public updates
*/

DROP POLICY IF EXISTS "Public can update races" ON races;

CREATE POLICY "Public can update races" ON races 
  FOR UPDATE 
  USING (true)
  WITH CHECK (true);
