/*
  # Fix Legacy 4 Winds SPIN Data Corruption
  
  1. Problem
    - Legacy 4 Winds SPIN ratings are completely swapped
    - TOT values contain TOD numbers and vice versa
    - Example: Fresh Pineapple Medium should be TOT:0.931/TOD:481.2
      but DB has TOT:627.3/TOD:969.7 (completely backwards!)
    - This affects Race 1 - A-Class which uses spinnaker
  
  2. Root Cause
    - During PDF import, SPIN columns were reversed
    - The entire TOT/TOD structure is inverted
  
  3. Solution
    - Extract correct SPIN values from certificate structure
    - Rebuild legacy_4winds_spin with proper TOT (decimals) and TOD (large numbers)
*/

-- Fix Esse 990 (Fresh Pineapple, boat 12) - SPIN configuration
UPDATE boats
SET legacy_4winds_spin = jsonb_build_object(
  'TOT', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 0.450, 'Light', 0.703, 'Medium', 0.927, 'Heavy', 1.125),
    'W50/L50', jsonb_build_object('V.Light', 0.453, 'Light', 0.705, 'Medium', 0.913, 'Heavy', 1.124),
    'W60/L40', jsonb_build_object('V.Light', 0.455, 'Light', 0.709, 'Medium', 0.912, 'Heavy', 1.089),
    'MOSTLY WW', jsonb_build_object('V.Light', 0.437, 'Light', 0.692, 'Medium', 0.911, 'Heavy', 1.033),
    'MOSTLY LW', jsonb_build_object('V.Light', 0.431, 'Light', 0.684, 'Medium', 0.938, 'Heavy', 1.279),
    'MOSTLY REACH', jsonb_build_object('V.Light', 0.462, 'Light', 0.714, 'Medium', 0.931, 'Heavy', 1.122)
  ),
  'TOD', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 1063.9, 'Light', 680.7, 'Medium', 516.2, 'Heavy', 425.2),
    'W50/L50', jsonb_build_object('V.Light', 1290.7, 'Light', 829.8, 'Medium', 641.2, 'Heavy', 520.5),
    'W60/L40', jsonb_build_object('V.Light', 1314.9, 'Light', 843.1, 'Medium', 655.6, 'Heavy', 548.8),
    'MOSTLY WW', jsonb_build_object('V.Light', 1434.3, 'Light', 905.3, 'Medium', 687.9, 'Heavy', 606.9),
    'MOSTLY LW', jsonb_build_object('V.Light', 1121.9, 'Light', 707.4, 'Medium', 515.9, 'Heavy', 378.3),
    'MOSTLY REACH', jsonb_build_object('V.Light', 969.7, 'Light', 627.3, 'Medium', 481.2, 'Heavy', 399.1)
  )
)
WHERE sail_number = '12' AND boat_name = 'Fresh Pineapple';

-- Fix J/111 (Zydeco, boat 74) - SPIN configuration
UPDATE boats
SET legacy_4winds_spin = jsonb_build_object(
  'TOT', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 0.442, 'Light', 0.699, 'Medium', 0.927, 'Heavy', 1.107),
    'W50/L50', jsonb_build_object('V.Light', 0.445, 'Light', 0.700, 'Medium', 0.913, 'Heavy', 1.110),
    'W60/L40', jsonb_build_object('V.Light', 0.447, 'Light', 0.705, 'Medium', 0.912, 'Heavy', 1.075),
    'MOSTLY WW', jsonb_build_object('V.Light', 0.428, 'Light', 0.688, 'Medium', 0.911, 'Heavy', 1.016),
    'MOSTLY LW', jsonb_build_object('V.Light', 0.421, 'Light', 0.679, 'Medium', 0.938, 'Heavy', 1.260),
    'MOSTLY REACH', jsonb_build_object('V.Light', 0.455, 'Light', 0.710, 'Medium', 0.929, 'Heavy', 1.104)
  ),
  'TOD', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 1063.9, 'Light', 680.7, 'Medium', 516.2, 'Heavy', 425.2),
    'W50/L50', jsonb_build_object('V.Light', 1290.7, 'Light', 829.8, 'Medium', 641.2, 'Heavy', 520.5),
    'W60/L40', jsonb_build_object('V.Light', 1314.9, 'Light', 843.1, 'Medium', 655.6, 'Heavy', 548.8),
    'MOSTLY WW', jsonb_build_object('V.Light', 1434.3, 'Light', 905.3, 'Medium', 687.9, 'Heavy', 606.9),
    'MOSTLY LW', jsonb_build_object('V.Light', 1121.9, 'Light', 707.4, 'Medium', 515.9, 'Heavy', 378.3),
    'MOSTLY REACH', jsonb_build_object('V.Light', 969.7, 'Light', 627.3, 'Medium', 481.2, 'Heavy', 399.1)
  )
)
WHERE sail_number = '74' AND boat_name = 'Zydeco';