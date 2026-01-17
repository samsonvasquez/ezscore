/*
  # Fix Remaining Legacy 4 Winds SPIN Data
  
  Extracted from raw certificates:
  - Boat 472 (Tigi III) MOSTLY REACH Medium: TOT:0.903, TOD:495.8
  - Boat 52899 (Atlantic Union II) MOSTLY REACH Medium: TOT:0.935, TOD:478.9
*/

-- Fix Boat 472 (Tigi III) - SPIN configuration
UPDATE boats
SET legacy_4winds_spin = jsonb_build_object(
  'TOT', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 0.428, 'Light', 0.679, 'Medium', 0.906, 'Heavy', 1.060),
    'W50/L50', jsonb_build_object('V.Light', 0.414, 'Light', 0.670, 'Medium', 0.912, 'Heavy', 1.080),
    'W60/L40', jsonb_build_object('V.Light', 0.422, 'Light', 0.680, 'Medium', 0.915, 'Heavy', 1.065),
    'MOSTLY WW', jsonb_build_object('V.Light', 0.431, 'Light', 0.687, 'Medium', 0.922, 'Heavy', 1.048),
    'MOSTLY LW', jsonb_build_object('V.Light', 0.394, 'Light', 0.638, 'Medium', 0.888, 'Heavy', 1.120),
    'MOSTLY REACH', jsonb_build_object('V.Light', 0.438, 'Light', 0.688, 'Medium', 0.903, 'Heavy', 1.048)
  ),
  'TOD', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 1118.3, 'Light', 704.5, 'Medium', 527.9, 'Heavy', 451.4),
    'W50/L50', jsonb_build_object('V.Light', 1413.2, 'Light', 873.3, 'Medium', 641.9, 'Heavy', 541.7),
    'W60/L40', jsonb_build_object('V.Light', 1414.9, 'Light', 879.4, 'Medium', 652.9, 'Heavy', 561.1),
    'MOSTLY WW', jsonb_build_object('V.Light', 1455.5, 'Light', 911.6, 'Medium', 679.8, 'Heavy', 598.0),
    'MOSTLY LW', jsonb_build_object('V.Light', 1227.9, 'Light', 758.0, 'Medium', 545.0, 'Heavy', 431.9),
    'MOSTLY REACH', jsonb_build_object('V.Light', 1022.3, 'Light', 650.7, 'Medium', 495.8, 'Heavy', 427.5)
  )
)
WHERE sail_number = '472' AND boat_name = 'Tigi III';

-- Fix Boat 52899 (Atlantic Union II) - SPIN configuration
UPDATE boats
SET legacy_4winds_spin = jsonb_build_object(
  'TOT', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 0.448, 'Light', 0.705, 'Medium', 0.932, 'Heavy', 1.085),
    'W50/L50', jsonb_build_object('V.Light', 0.441, 'Light', 0.695, 'Medium', 0.927, 'Heavy', 1.095),
    'W60/L40', jsonb_build_object('V.Light', 0.444, 'Light', 0.698, 'Medium', 0.926, 'Heavy', 1.076),
    'MOSTLY WW', jsonb_build_object('V.Light', 0.434, 'Light', 0.690, 'Medium', 0.922, 'Heavy', 1.051),
    'MOSTLY LW', jsonb_build_object('V.Light', 0.426, 'Light', 0.679, 'Medium', 0.926, 'Heavy', 1.150),
    'MOSTLY REACH', jsonb_build_object('V.Light', 0.462, 'Light', 0.719, 'Medium', 0.935, 'Heavy', 1.078)
  ),
  'TOD', jsonb_build_object(
    'RANDOM LEG', jsonb_build_object('V.Light', 1067.7, 'Light', 678.9, 'Medium', 513.3, 'Heavy', 441.0),
    'W50/L50', jsonb_build_object('V.Light', 1326.4, 'Light', 842.2, 'Medium', 631.2, 'Heavy', 534.3),
    'W60/L40', jsonb_build_object('V.Light', 1345.2, 'Light', 856.0, 'Medium', 645.6, 'Heavy', 555.3),
    'MOSTLY WW', jsonb_build_object('V.Light', 1443.3, 'Light', 908.6, 'Medium', 679.5, 'Heavy', 596.1),
    'MOSTLY LW', jsonb_build_object('V.Light', 1136.3, 'Light', 712.9, 'Medium', 522.3, 'Heavy', 420.7),
    'MOSTLY REACH', jsonb_build_object('V.Light', 969.2, 'Light', 622.6, 'Medium', 478.9, 'Heavy', 415.5)
  )
)
WHERE sail_number = '52899' AND boat_name = 'Atlantic Union II';