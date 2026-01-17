export interface Database {
  public: {
    Tables: {
      boats: {
        Row: Boat;
        Insert: BoatInsert;
        Update: BoatUpdate;
      };
      regattas: {
        Row: Regatta;
        Insert: RegattaInsert;
        Update: RegattaUpdate;
      };
      races: {
        Row: Race;
        Insert: RaceInsert;
        Update: RaceUpdate;
      };
      race_entries: {
        Row: RaceEntry;
        Insert: RaceEntryInsert;
        Update: RaceEntryUpdate;
      };
      race_results: {
        Row: RaceResult;
        Insert: RaceResultInsert;
        Update: RaceResultUpdate;
      };
      series_results: {
        Row: SeriesResult;
        Insert: SeriesResultInsert;
        Update: SeriesResultUpdate;
      };
      boat_edits: {
        Row: BoatEdit;
        Insert: BoatEditInsert;
        Update: BoatEditUpdate;
      };
    };
  };
}

export interface Boat {
  id: string;
  created_at: string;
  updated_at: string;
  certificate_number: string;
  cert_group: string;
  issue_date: string | null;
  exp_date: string | null;
  valid_year: number | null;
  class: string;
  configuration: string;
  sail_number: string;
  boat_name: string;
  year_built: number | null;
  builder: string;
  owner_name: string;
  loa: number | null;
  lwl: number | null;
  rated_length: number | null;
  beam_max: number | null;
  draft: number | null;
  draft_shoal: number | null;
  disp_empty: number | null;
  disp_sailing: number | null;
  crew_weight: number | null;
  gph_spin_tot: number | null;
  gph_spin_tod: number | null;
  ir_spin_tot: number | null;
  ir_spin_tod: number | null;
  phrf_spin_bm: number | null;
  gph_nonspin_tot: number | null;
  gph_nonspin_tod: number | null;
  ir_nonspin_tot: number | null;
  ir_nonspin_tod: number | null;
  phrf_nonspin_bm: number | null;
  pcs_ratings_spin: Record<string, any>;
  pcs_ratings_nonspin: Record<string, any>;
  polar_allowances_spin: Record<string, any>;
  polar_allowances_nonspin: Record<string, any>;
  legacy_4winds_spin: Record<string, any>;
  legacy_4winds_nonspin: Record<string, any>;
  standard_5winds_spin: Record<string, any>;
  standard_5winds_nonspin: Record<string, any>;
  standard_single_wind_spin: Record<string, any>;
  standard_single_wind_nonspin: Record<string, any>;
  phrf_single_wind_spin: Record<string, any>;
  phrf_single_wind_nonspin: Record<string, any>;
  phrf_5winds_spin: Record<string, any>;
  phrf_5winds_nonspin: Record<string, any>;
  raw_certificate_data: Record<string, any>;
}

export type BoatInsert = Omit<Boat, 'id' | 'created_at' | 'updated_at'>;
export type BoatUpdate = Partial<BoatInsert>;

export interface Regatta {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  start_date: string;
  end_date: string;
  location: string;
  description: string;
  scoring_method: string;
  num_races: number;
  num_throwouts: number;
  status: string;
  legacy_format: string;
}

export type RegattaInsert = Omit<Regatta, 'id' | 'created_at' | 'updated_at'>;
export type RegattaUpdate = Partial<RegattaInsert>;

export interface Race {
  id: string;
  created_at: string;
  updated_at: string;
  regatta_id: string | null;
  race_number: number;
  race_name: string;
  race_date: string;
  course_type: string;
  course_distance: number;
  wind_category: string;
  wind_category_4winds: string | null;
  wind_speed: number | null;
  scheduled_start: string | null;
  actual_start: string | null;
  uses_spinnaker: boolean;
  status: string;
  notes: string;
  pcs_indexed_wind: number | null;
  scratch_boat_id: string | null;
  scratch_boat?: Boat;
}

export type RaceInsert = Omit<Race, 'id' | 'created_at' | 'updated_at'>;
export type RaceUpdate = Partial<RaceInsert>;

export interface RaceEntry {
  id: string;
  created_at: string;
  updated_at: string;
  race_id: string;
  boat_id: string;
  finish_time: string | null;
  elapsed_seconds: number | null;
  status: string;
}

export type RaceEntryInsert = Omit<RaceEntry, 'id' | 'created_at' | 'updated_at'>;
export type RaceEntryUpdate = Partial<RaceEntryInsert>;

export interface RaceResult {
  id: string;
  created_at: string;
  race_entry_id: string;
  rating_system: string;
  corrected_seconds: number | null;
  position: number | null;
  points: number | null;
  rating_used: string | null;
}

export type RaceResultInsert = Omit<RaceResult, 'id' | 'created_at'>;
export type RaceResultUpdate = Partial<Omit<RaceResultInsert, 'race_entry_id' | 'rating_system'>>;

export interface SeriesResult {
  id: string;
  created_at: string;
  updated_at: string;
  regatta_id: string;
  boat_id: string;
  rating_system: string;
  total_points: number;
  races_sailed: number;
  races_counted: number;
  series_position: number | null;
}

export type SeriesResultInsert = Omit<SeriesResult, 'id' | 'created_at' | 'updated_at'>;
export type SeriesResultUpdate = Partial<SeriesResultInsert>;

export interface BoatEdit {
  id: string;
  created_at: string;
  boat_id: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  edited_by: string;
  reason: string;
}

export type BoatEditInsert = Omit<BoatEdit, 'id' | 'created_at'>;
export type BoatEditUpdate = Partial<BoatEditInsert>;

export const COURSE_TYPES = [
  'RANDOM LEG',
  'W50/L50',
  'W60/L40',
  'MOSTLY WW',
  'MOSTLY LW',
  'MOSTLY REACH'
] as const;

export const WIND_CATEGORIES_5 = [
  'V.Light (<5)',
  'Light (5-7)',
  'Lt/Med (7-9)',
  'Medium (9-15)',
  'Heavy (>15)'
] as const;

export const WIND_CATEGORIES_4 = [
  'V.Light',
  'Light',
  'Medium',
  'Heavy'
] as const;

export const RATING_SYSTEMS = [
  'PCS Indexed Wind',
  'Benchmark GPH ToT',
  'Benchmark GPH ToD',
  'Benchmark IR# ToT',
  'Benchmark IR# ToD',
  'Standard 5 Winds ToT',
  'Standard 5 Winds ToD',
  'Standard 1 Wind ToT',
  'Standard 1 Wind ToD',
  'Legacy 4 Winds ToT',
  'Legacy 4 Winds ToD',
  'PHRF Benchmark',
  'PHRF Multi-Course Single Wind',
  'PHRF Multi-Course 5 Winds'
] as const;

export type CourseType = typeof COURSE_TYPES[number];
export type WindCategory5 = typeof WIND_CATEGORIES_5[number];
export type WindCategory4 = typeof WIND_CATEGORIES_4[number];
export type RatingSystem = typeof RATING_SYSTEMS[number];
