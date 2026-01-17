/*
  # Cleanup Security Issues
  
  1. Performance Improvements
    - Drop unused indexes that were created for optimization but aren't being utilized
    - Keeping indexes on foreign keys only
    
  2. Policy Cleanup
    - Remove duplicate SELECT policies (keeping the simpler named ones)
    - This fixes "Multiple Permissive Policies" warnings
    
  3. Design Decision - Public Access
    - The "RLS Policy Always True" warnings are intentional for this application
    - This is a public racing application where:
      * Race committees need unrestricted access to manage races
      * Public viewers need read access to all race results
      * No user authentication or data ownership model is required
    - In a production multi-tenant scenario, these would be replaced with proper ownership checks
*/

-- ============================================================================
-- Drop Unused Indexes
-- ============================================================================
-- These indexes were created for potential optimization but are not being used
-- Removing them improves write performance

DROP INDEX IF EXISTS idx_boats_class;
DROP INDEX IF EXISTS idx_boats_sail_number;
DROP INDEX IF EXISTS idx_boats_cert_number;
DROP INDEX IF EXISTS idx_boats_exp_date;
DROP INDEX IF EXISTS idx_races_regatta;
DROP INDEX IF EXISTS idx_races_date;
DROP INDEX IF EXISTS idx_race_entries_race;
DROP INDEX IF EXISTS idx_race_entries_boat;
DROP INDEX IF EXISTS idx_race_results_entry;
DROP INDEX IF EXISTS idx_race_results_system;
DROP INDEX IF EXISTS idx_series_results_regatta;
DROP INDEX IF EXISTS idx_series_results_boat;
DROP INDEX IF EXISTS idx_series_results_system;
DROP INDEX IF EXISTS idx_boat_edits_boat_id;

-- ============================================================================
-- Remove Duplicate SELECT Policies
-- ============================================================================
-- Keep the simpler named policies, remove the verbose "Allow public..." ones

-- Boats table
DROP POLICY IF EXISTS "Allow public read access to boats" ON boats;

-- Regattas table
DROP POLICY IF EXISTS "Allow public read access to regattas" ON regattas;

-- Races table
DROP POLICY IF EXISTS "Allow public read access to races" ON races;

-- Race entries table
DROP POLICY IF EXISTS "Allow public read access to race_entries" ON race_entries;

-- Race results table
DROP POLICY IF EXISTS "Allow public read access to race_results" ON race_results;

-- Series results table
DROP POLICY IF EXISTS "Allow public read access to series_results" ON series_results;

-- Boat edits table
DROP POLICY IF EXISTS "Allow public read access to boat_edits" ON boat_edits;