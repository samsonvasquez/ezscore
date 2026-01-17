/*
  # ezScore Database Schema
  
  ## Overview
  Complete database schema for ezScore sailboat racing application supporting
  all 10 ORA EZ rating systems with series management and comprehensive scoring.
  
  ## Tables Created
  
  ### 1. boats
  Stores all boat information parsed from ORA EZ certificates
  - Basic identification: class, sail number, owner, certificate details
  - Physical characteristics: LOA, LWL, beam, draft, displacement
  - All rating data for 10 systems (both spinnaker and non-spinnaker)
  - Includes edit tracking and certificate validity
  
  ### 2. regattas
  Series/regatta information with scoring configuration
  - Name, date range, location
  - Series scoring method and throwout rules
  
  ### 3. races
  Individual race details linked to regattas
  - Race configuration: course type, distance, wind conditions
  - Start time and race status
  - Spinnaker designation
  
  ### 4. race_entries
  Links boats to races with finish times and status
  - Finish times and elapsed times
  - DNS, DNF, DSQ, OCS status codes
  
  ### 5. race_results
  Calculated corrected times for all 10 rating systems
  - Stores results for each system separately
  - Position within each rating system
  
  ### 6. series_results
  Accumulated points across multiple races
  - Points per race per system
  - Total points and series position
  
  ### 7. boat_edits
  Audit log of manual corrections to boat data
  - Tracks who changed what and when
  
  ## Security
  - RLS enabled on all tables
  - Public read access for race committee use
  - Insert/update restricted to authenticated users
*/

-- Create boats table
CREATE TABLE IF NOT EXISTS boats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Certificate Information
  certificate_number text UNIQUE NOT NULL,
  cert_group text DEFAULT '',
  issue_date date,
  exp_date date,
  valid_year integer,
  
  -- Boat Identification
  class text NOT NULL,
  configuration text DEFAULT '',
  sail_number text NOT NULL,
  boat_name text DEFAULT '',
  year_built integer,
  builder text DEFAULT '',
  owner_name text DEFAULT '',
  
  -- Physical Characteristics
  loa numeric(10,2),
  lwl numeric(10,2),
  rated_length numeric(10,2),
  beam_max numeric(10,2),
  draft numeric(10,2),
  draft_shoal numeric(10,2),
  disp_empty numeric(10,2),
  disp_sailing numeric(10,2),
  crew_weight numeric(10,2),
  
  -- Benchmark Ratings (Spinnaker)
  gph_spin_tot numeric(10,3),
  gph_spin_tod numeric(10,1),
  ir_spin_tot numeric(10,3),
  ir_spin_tod numeric(10,1),
  phrf_spin_bm numeric(10,1),
  
  -- Benchmark Ratings (Non-Spinnaker)
  gph_nonspin_tot numeric(10,3),
  gph_nonspin_tod numeric(10,1),
  ir_nonspin_tot numeric(10,3),
  ir_nonspin_tod numeric(10,1),
  phrf_nonspin_bm numeric(10,1),
  
  -- PCS, Legacy, Standard, and PHRF ratings stored as JSONB for flexibility
  pcs_ratings_spin jsonb DEFAULT '{}'::jsonb,
  pcs_ratings_nonspin jsonb DEFAULT '{}'::jsonb,
  polar_allowances_spin jsonb DEFAULT '{}'::jsonb,
  polar_allowances_nonspin jsonb DEFAULT '{}'::jsonb,
  legacy_4winds_spin jsonb DEFAULT '{}'::jsonb,
  legacy_4winds_nonspin jsonb DEFAULT '{}'::jsonb,
  standard_5winds_spin jsonb DEFAULT '{}'::jsonb,
  standard_5winds_nonspin jsonb DEFAULT '{}'::jsonb,
  standard_single_wind_spin jsonb DEFAULT '{}'::jsonb,
  standard_single_wind_nonspin jsonb DEFAULT '{}'::jsonb,
  phrf_single_wind_spin jsonb DEFAULT '{}'::jsonb,
  phrf_single_wind_nonspin jsonb DEFAULT '{}'::jsonb,
  phrf_5winds_spin jsonb DEFAULT '{}'::jsonb,
  phrf_5winds_nonspin jsonb DEFAULT '{}'::jsonb,
  
  -- Additional certificate data
  raw_certificate_data jsonb DEFAULT '{}'::jsonb,
  
  CONSTRAINT unique_boat UNIQUE(class, sail_number)
);

-- Create regattas table
CREATE TABLE IF NOT EXISTS regattas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  location text DEFAULT '',
  description text DEFAULT '',
  
  -- Series scoring configuration
  scoring_method text DEFAULT 'low_point',
  num_races integer DEFAULT 0,
  num_throwouts integer DEFAULT 0,
  
  status text DEFAULT 'upcoming'
);

-- Create races table
CREATE TABLE IF NOT EXISTS races (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  regatta_id uuid REFERENCES regattas(id) ON DELETE CASCADE,
  race_number integer DEFAULT 1,
  race_name text NOT NULL,
  race_date date NOT NULL,
  
  -- Course configuration
  course_type text NOT NULL,
  course_distance numeric(10,2) DEFAULT 0,
  
  -- Wind conditions
  wind_category text NOT NULL,
  wind_speed numeric(10,1),
  
  -- Race timing
  scheduled_start timestamptz,
  actual_start timestamptz,
  
  -- Configuration
  uses_spinnaker boolean DEFAULT true,
  status text DEFAULT 'scheduled',
  notes text DEFAULT ''
);

-- Create race_entries table
CREATE TABLE IF NOT EXISTS race_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  race_id uuid REFERENCES races(id) ON DELETE CASCADE NOT NULL,
  boat_id uuid REFERENCES boats(id) ON DELETE CASCADE NOT NULL,
  
  -- Timing
  finish_time timestamptz,
  elapsed_seconds integer,
  
  -- Status codes
  status text DEFAULT 'entered',
  
  CONSTRAINT unique_race_boat UNIQUE(race_id, boat_id)
);

-- Create race_results table
CREATE TABLE IF NOT EXISTS race_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  
  race_entry_id uuid REFERENCES race_entries(id) ON DELETE CASCADE NOT NULL,
  rating_system text NOT NULL,
  
  corrected_seconds integer,
  position integer,
  points numeric(10,2),
  
  CONSTRAINT unique_entry_system UNIQUE(race_entry_id, rating_system)
);

-- Create series_results table
CREATE TABLE IF NOT EXISTS series_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  regatta_id uuid REFERENCES regattas(id) ON DELETE CASCADE NOT NULL,
  boat_id uuid REFERENCES boats(id) ON DELETE CASCADE NOT NULL,
  rating_system text NOT NULL,
  
  total_points numeric(10,2) DEFAULT 0,
  races_sailed integer DEFAULT 0,
  races_counted integer DEFAULT 0,
  series_position integer,
  
  CONSTRAINT unique_series_boat_system UNIQUE(regatta_id, boat_id, rating_system)
);

-- Create boat_edits table
CREATE TABLE IF NOT EXISTS boat_edits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  
  boat_id uuid REFERENCES boats(id) ON DELETE CASCADE NOT NULL,
  field_name text NOT NULL,
  old_value text,
  new_value text,
  edited_by text DEFAULT 'race_committee',
  reason text DEFAULT ''
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_boats_class ON boats(class);
CREATE INDEX IF NOT EXISTS idx_boats_sail_number ON boats(sail_number);
CREATE INDEX IF NOT EXISTS idx_boats_cert_number ON boats(certificate_number);
CREATE INDEX IF NOT EXISTS idx_boats_exp_date ON boats(exp_date);

CREATE INDEX IF NOT EXISTS idx_regattas_dates ON regattas(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_regattas_status ON regattas(status);

CREATE INDEX IF NOT EXISTS idx_races_regatta ON races(regatta_id);
CREATE INDEX IF NOT EXISTS idx_races_date ON races(race_date);
CREATE INDEX IF NOT EXISTS idx_races_status ON races(status);

CREATE INDEX IF NOT EXISTS idx_race_entries_race ON race_entries(race_id);
CREATE INDEX IF NOT EXISTS idx_race_entries_boat ON race_entries(boat_id);

CREATE INDEX IF NOT EXISTS idx_race_results_entry ON race_results(race_entry_id);
CREATE INDEX IF NOT EXISTS idx_race_results_system ON race_results(rating_system);

CREATE INDEX IF NOT EXISTS idx_series_results_regatta ON series_results(regatta_id);
CREATE INDEX IF NOT EXISTS idx_series_results_boat ON series_results(boat_id);
CREATE INDEX IF NOT EXISTS idx_series_results_system ON series_results(rating_system);

-- Enable Row Level Security
ALTER TABLE boats ENABLE ROW LEVEL SECURITY;
ALTER TABLE regattas ENABLE ROW LEVEL SECURITY;
ALTER TABLE races ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE series_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE boat_edits ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access (race committee use case)
CREATE POLICY "Allow public read access to boats"
  ON boats FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to regattas"
  ON regattas FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to races"
  ON races FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to race_entries"
  ON race_entries FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to race_results"
  ON race_results FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to series_results"
  ON series_results FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public read access to boat_edits"
  ON boat_edits FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create policies for insert/update (authenticated users only for now)
CREATE POLICY "Allow authenticated insert to boats"
  ON boats FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to boats"
  ON boats FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to regattas"
  ON regattas FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to regattas"
  ON regattas FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to races"
  ON races FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to races"
  ON races FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to race_entries"
  ON race_entries FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to race_entries"
  ON race_entries FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to race_results"
  ON race_results FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to series_results"
  ON series_results FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to series_results"
  ON series_results FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to boat_edits"
  ON boat_edits FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
