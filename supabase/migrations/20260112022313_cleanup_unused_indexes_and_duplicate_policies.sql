/*
  # Cleanup Unused Indexes and Duplicate Policies

  1. Removed Indexes
    - `idx_race_entries_race_id` - unused index on race_entries
    - `idx_series_results_regatta_id` - unused index on series_results
    - `idx_race_results_race_entry_id` - unused index on race_results

  2. Removed Duplicate Policies
    - Removed redundant SELECT policies on all tables
    - Kept single "Public read access" policy per table that covers both anon and authenticated roles

  3. Tables Affected
    - boat_edits: removed "Public read access to boat_edits", "Authenticated users can read boat_edits"
    - boats: removed "Public read access to boats", "Authenticated users can read boats"
    - race_entries: removed "Public read access to race_entries", "Authenticated users can read race_entries"
    - race_results: removed "Public read access to race_results", "Authenticated users can read race_results"
    - races: removed "Public read access to races", "Authenticated users can read races"
    - regattas: removed "Public read access to regattas", "Authenticated users can read regattas"
    - series_results: removed "Public read access to series_results", "Authenticated users can read series_results"

  4. Security Note
    - This application operates without authentication by design
    - Public write access policies are intentional for this use case
*/

-- Drop unused indexes
DROP INDEX IF EXISTS idx_race_entries_race_id;
DROP INDEX IF EXISTS idx_series_results_regatta_id;
DROP INDEX IF EXISTS idx_race_results_race_entry_id;

-- Remove duplicate SELECT policies from boat_edits
DROP POLICY IF EXISTS "Public read access to boat_edits" ON boat_edits;
DROP POLICY IF EXISTS "Authenticated users can read boat_edits" ON boat_edits;

-- Remove duplicate SELECT policies from boats
DROP POLICY IF EXISTS "Public read access to boats" ON boats;
DROP POLICY IF EXISTS "Authenticated users can read boats" ON boats;

-- Remove duplicate SELECT policies from race_entries
DROP POLICY IF EXISTS "Public read access to race_entries" ON race_entries;
DROP POLICY IF EXISTS "Authenticated users can read race_entries" ON race_entries;

-- Remove duplicate SELECT policies from race_results
DROP POLICY IF EXISTS "Public read access to race_results" ON race_results;
DROP POLICY IF EXISTS "Authenticated users can read race_results" ON race_results;

-- Remove duplicate SELECT policies from races
DROP POLICY IF EXISTS "Public read access to races" ON races;
DROP POLICY IF EXISTS "Authenticated users can read races" ON races;

-- Remove duplicate SELECT policies from regattas
DROP POLICY IF EXISTS "Public read access to regattas" ON regattas;
DROP POLICY IF EXISTS "Authenticated users can read regattas" ON regattas;

-- Remove duplicate SELECT policies from series_results
DROP POLICY IF EXISTS "Public read access to series_results" ON series_results;
DROP POLICY IF EXISTS "Authenticated users can read series_results" ON series_results;
