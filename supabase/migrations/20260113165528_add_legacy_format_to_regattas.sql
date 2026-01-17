/*
  # Add Legacy Format Selection to Regattas

  1. New Columns
    - `legacy_format` (text) - Specifies whether boats use "4winds" or "5winds" legacy ratings
      Default: "4winds" for backward compatibility

  2. Purpose
    - Allows users to specify which legacy rating system was used for boat certificates
    - Prevents data mapping confusion between 4-wind and 5-wind systems
    - Ensures correct column lookups during scoring
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'regattas' AND column_name = 'legacy_format'
  ) THEN
    ALTER TABLE regattas ADD COLUMN legacy_format text DEFAULT '4winds';
  END IF;
END $$;
