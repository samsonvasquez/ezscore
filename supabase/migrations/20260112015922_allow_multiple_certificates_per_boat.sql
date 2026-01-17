/*
  # Allow Multiple Certificates Per Boat

  ## Changes
  1. Remove unique constraint on (class, sail_number) combination
     - Allows the same boat to have multiple certificates
     - Only certificate_number remains unique (as it should be)
  
  ## Reasoning
  A single boat can have multiple valid certificates with different certificate numbers
  (e.g., different years, different configurations, etc.). The certificate number is 
  the true unique identifier, not the boat itself.
*/

-- Drop the unique constraint on class and sail_number
ALTER TABLE boats DROP CONSTRAINT IF EXISTS unique_boat;
