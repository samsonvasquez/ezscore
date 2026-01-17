import { useState } from 'react';
import { Calculator, Wind, Ruler, Clock, ChevronDown, ChevronRight, Info } from 'lucide-react';
import { RATING_SYSTEMS } from '../lib/types';

interface RatingSystemInfo {
  id: string;
  name: string;
  category: string;
  type: 'ToT' | 'ToD' | 'PCS';
  formula: string;
  description: string;
  variables: { symbol: string; name: string; description: string }[];
  example: string;
  notes: string[];
}

function getSystemDisplayName(systemName: string): string {
  const systemIndex = Array.from(RATING_SYSTEMS).indexOf(systemName);
  if (systemIndex === -1) return systemName;
  return `${systemIndex + 1}. ${systemName}`;
}

const RATING_SYSTEMS_INFO: RatingSystemInfo[] = [
  {
    id: 'pcs',
    name: 'PCS Indexed Wind',
    category: 'ORC Performance Curve',
    type: 'PCS',
    formula: 'Ranking = Highest IWS | CT = Boat_Elapsed × (Indexed_Wind / Boat_IWS)',
    description: `PCS is the most sophisticated ORC scoring method, using the full performance curve of each yacht. Instead of a fixed handicap, PCS asks: "Given their performance curve, what wind would this boat have needed to sail this fast?"

The system works in four steps:
1. Calculate each boat's pace (seconds per nautical mile = Elapsed Time / Course Distance)
2. Find each boat's Implied Wind Speed (IWS) by interpolating where their pace falls on their PCS performance curve
3. The boat with the HIGHEST IWS wins - they performed best relative to their theoretical potential
4. Use the scratch boat's IWS as the "indexed wind" for corrected time calculations

IMPORTANT: The ranking is determined purely by IWS (highest wins). Corrected times are calculated for visualization and are secondary - they always maintain IWS ranking order.

Scratch Boat Selection: A "scratch boat" is automatically assigned based on the fastest-rated boat in the PCS curve for the given course type. If the race lacks a scratch boat designation and boats with PCS data finish, the system automatically sets the fastest-rated boat as the scratch boat. For scoring purposes, the scratch boat's IWS becomes the "indexed wind" used to calculate all corrected times.

Ghost Boat: If no Farr 40 is in the fleet, the system automatically creates a "ghost" Farr 40 with the highest IWS observed in the race. This ghost boat serves as a reference point for scoring calculations but doesn't count toward final results.

This method automatically adapts to actual race conditions without requiring wind measurements.`,
    variables: [
      { symbol: 'IWS', name: 'Implied Wind Speed', description: 'Wind speed where boat\'s actual s/NM matches their performance curve. The boat with HIGHEST IWS is ranked 1st.' },
      { symbol: 'Indexed Wind', name: 'Scratch Boat Wind', description: 'The scratch boat\'s IWS, capped between 6-20 kts per ORC rules (or manually overridden)' },
      { symbol: 's/NM', name: 'Seconds per Nautical Mile', description: 'Elapsed Time / Course Distance (each boat\'s actual pace)' },
      { symbol: 'Boat_Elapsed', name: 'Each Boat\'s Elapsed Time', description: 'The actual time taken by this boat to complete the race' }
    ],
    example: `10 NM W50/L50 course - Three boats finish:

Boat A: Elapsed 6000s, pace = 600 s/NM
  PCS curve shows 600 s/NM at 12.0 kts IWS

Boat B: Elapsed 6500s, pace = 650 s/NM
  PCS curve shows 650 s/NM at 10.0 kts IWS

Boat C: Elapsed 7000s, pace = 700 s/NM
  PCS curve shows 700 s/NM at 8.0 kts IWS

RANKING (by highest IWS):
  1st: Boat A (IWS = 12.0 kts) → Scratch boat, Indexed Wind = 12.0 kts
  2nd: Boat B (IWS = 10.0 kts)
  3rd: Boat C (IWS = 8.0 kts)

CORRECTED TIMES (for display - shows performance margins):
  Boat A: 6000 × (12.0 ÷ 12.0) = 6000s
  Boat B: 6500 × (12.0 ÷ 10.0) = 7800s
  Boat C: 7000 × (12.0 ÷ 8.0) = 10500s`,
    notes: [
      'HIGHEST Implied Wind Speed wins - this is the core PCS principle',
      'Ranking is determined by IWS; corrected times are secondary for visualization only',
      'IWS represents how efficiently a boat performed relative to its performance curve',
      'Each boat uses its own elapsed time in the corrected time formula',
      'Indexed Wind (from scratch boat) is capped 6-20 kts, or can be manually overridden',
      'PCS ratings are specific to course type (Random Leg, W50/L50, etc.) and spinnaker configuration',
      'Interpolation is used when actual pace falls between defined wind speed columns',
      'If a scratch boat is not set and boats lack PCS data, corrected times will show a penalty (+999999s)',
      'If no Farr 40 participates, a "ghost" Farr 40 is generated at the highest IWS as a scoring reference'
    ]
  },
  {
    id: 'benchmark-gph-tot',
    name: 'Benchmark GPH ToT',
    category: 'ORC Benchmark',
    type: 'ToT',
    formula: 'Corrected Time = Elapsed Time / TCF',
    description: `Simple Time on Time scoring using a single GPH-based Time Correction Factor. This is the most basic ORC rating format, with one ToT value per spinnaker configuration regardless of course type or wind conditions.

The Benchmark GPH ToT rating appears at the top of ORC certificates as the primary reference rating. It represents an averaged performance across all conditions.`,
    variables: [
      { symbol: 'TCF', name: 'Time Correction Factor', description: 'Single GPH-based ToT value from certificate' },
      { symbol: 'Elapsed Time', name: 'Race Elapsed Time', description: 'Total time taken to complete the race' }
    ],
    example: `Spinnaker Configuration
Elapsed Time: 7200 seconds
Benchmark GPH ToT: 0.886

Corrected Time = 7200 / 0.886 = 8126 seconds`,
    notes: [
      'Simplest ORC scoring method',
      'Single value per spinnaker configuration',
      'Does not account for course type or wind conditions',
      'Higher TCF indicates a faster boat',
      'Listed as "GPH" in the Benchmark Ratings section of certificates'
    ]
  },
  {
    id: 'benchmark-gph-tod',
    name: 'Benchmark GPH ToD',
    category: 'ORC Benchmark',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (ToD Rating x Distance)',
    description: `Simple Time on Distance scoring using a single GPH-based rating. This provides a seconds-per-nautical-mile allowance that does not vary by course type or wind conditions.

The Benchmark GPH ToD rating appears at the top of ORC certificates alongside the ToT value. It's ideal for clubs that prefer ToD scoring but want the simplicity of a single rating.`,
    variables: [
      { symbol: 'ToD Rating', name: 'Time on Distance Rating', description: 'Single GPH-based seconds per NM from certificate' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' },
      { symbol: 'Time Allowance', name: 'Calculated Adjustment', description: 'ToD Rating x Distance' }
    ],
    example: `Spinnaker Configuration, Distance: 10.0 NM
Elapsed Time: 6000 seconds
Benchmark GPH ToD: 595.5 seconds/NM

Time Allowance = 595.5 x 10.0 = 5955 seconds
Corrected Time = 6000 - 5955 = 45 seconds`,
    notes: [
      'Simple single-rating ToD system',
      'Requires accurate course distance measurement',
      'Higher ToD rating indicates a slower boat (gets more allowance)',
      'Does not account for course type or wind conditions',
      'Listed as "GPH" ToD value in Benchmark Ratings section'
    ]
  },
  {
    id: 'benchmark-ir-tot',
    name: 'Benchmark IR# ToT',
    category: 'ORC Benchmark',
    type: 'ToT',
    formula: 'Corrected Time = Elapsed Time / TCF',
    description: `Simple Time on Time scoring using a single International Rule Number (IR#) based Time Correction Factor. This provides the same simplicity as Benchmark GPH ToT but uses the IR# rating system.

The IR# system provides compatibility with traditional rating methods while using ORC's VPP calculations. Some jurisdictions prefer IR# over GPH for historical reasons.`,
    variables: [
      { symbol: 'TCF', name: 'Time Correction Factor', description: 'Single IR#-based ToT value from certificate' },
      { symbol: 'Elapsed Time', name: 'Race Elapsed Time', description: 'Total time taken to complete the race' }
    ],
    example: `Spinnaker Configuration
Elapsed Time: 7200 seconds
Benchmark IR# ToT: 0.874

Corrected Time = 7200 / 0.874 = 8237 seconds`,
    notes: [
      'Simplest IR#-based scoring method',
      'Single value per spinnaker configuration',
      'IR# and GPH produce similar but not identical ratings',
      'Some fleets prefer IR# for historical continuity',
      'Listed as "IR#" in the Benchmark Ratings section of certificates'
    ]
  },
  {
    id: 'benchmark-ir-tod',
    name: 'Benchmark IR# ToD',
    category: 'ORC Benchmark',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (ToD Rating x Distance)',
    description: `Simple Time on Distance scoring using a single International Rule Number (IR#) based rating. This provides seconds-per-nautical-mile allowance using the IR# system instead of GPH.

Like Benchmark GPH ToD, this is a simple single-value system ideal for clubs that want ToD scoring without the complexity of multi-course or multi-wind ratings.`,
    variables: [
      { symbol: 'ToD Rating', name: 'Time on Distance Rating', description: 'Single IR#-based seconds per NM from certificate' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' },
      { symbol: 'Time Allowance', name: 'Calculated Adjustment', description: 'ToD Rating x Distance' }
    ],
    example: `Spinnaker Configuration, Distance: 10.0 NM
Elapsed Time: 6000 seconds
Benchmark IR# ToD: 610.3 seconds/NM

Time Allowance = 610.3 x 10.0 = 6103 seconds
Corrected Time = 6000 - 6103 = -103 seconds`,
    notes: [
      'Simple single-rating ToD system using IR#',
      'Requires accurate course distance measurement',
      'IR# ToD values may differ from GPH ToD values',
      'Does not account for course type or wind conditions',
      'Listed as "IR#" ToD value in Benchmark Ratings section'
    ]
  },
  {
    id: 'mc5w-tot-gph',
    name: 'Standard 5 Winds ToT',
    category: 'ORC Standard',
    type: 'ToT',
    formula: 'Corrected Time = Elapsed Time / TCF',
    description: `Time on Time (ToT) scoring using General Purpose Handicap (GPH) ratings. This system uses a matrix of ratings that vary by both course type and wind condition, providing excellent accuracy across different racing scenarios.

The GPH-based ToT system divides a boat's elapsed time by their Time Correction Factor. Faster boats have higher TCFs, so dividing by a larger number produces a lower corrected time.

With 6 course types and 5 wind categories, this provides 30 different rating combinations per boat, allowing precise handicapping for virtually any race condition.`,
    variables: [
      { symbol: 'TCF', name: 'Time Correction Factor', description: 'GPH-based rating from TOT table for specific course/wind combination' },
      { symbol: 'Course Type', name: 'Course Configuration', description: 'RANDOM LEG, W50/L50, W60/L40, MOSTLY WW, MOSTLY LW, or MOSTLY REACH' },
      { symbol: 'Wind Category', name: 'Wind Condition', description: 'V.Light (<5), Light (5-7), Lt/Med (7-9), Medium (9-15), or Heavy (>15)' }
    ],
    example: `Course: W50/L50, Wind: Medium (9-15)
Elapsed Time: 7200 seconds
TCF (from table): 1.0456

Corrected Time = 7200 / 1.0456 = 6886 seconds`,
    notes: [
      'GPH is derived from ORC\'s Velocity Prediction Program (VPP)',
      'Higher TCF indicates a faster boat',
      'Falls back to base GPH Spin/Non-Spin ToT if specific rating unavailable',
      'Course type should match actual course sailed for best accuracy'
    ]
  },
  {
    id: 'mc5w-tod-gph',
    name: 'Standard 5 Winds ToD',
    category: 'ORC Standard',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (ToD Rating x Distance)',
    description: `Time on Distance (ToD) scoring using General Purpose Handicap ratings. This method calculates a time allowance based on course distance, then subtracts it from elapsed time.

The ToD rating represents seconds per nautical mile that slower boats are "given" relative to a scratch boat. Slower boats have higher ToD ratings (more seconds per mile allowance), while faster boats have lower or negative ratings.

This system is intuitive for spectators as it shows how much time a boat gains or loses per mile sailed.`,
    variables: [
      { symbol: 'ToD Rating', name: 'Time on Distance Rating', description: 'Seconds per nautical mile allowance from TOD table' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles of the race course' },
      { symbol: 'Time Allowance', name: 'Calculated Adjustment', description: 'ToD Rating x Distance (can be positive or negative)' }
    ],
    example: `Course: RANDOM LEG, Wind: Light (5-7), Distance: 12.5 NM
Elapsed Time: 9000 seconds
ToD Rating: 45.2 seconds/NM

Time Allowance = 45.2 x 12.5 = 565 seconds
Corrected Time = 9000 - 565 = 8435 seconds`,
    notes: [
      'Requires accurate course distance measurement',
      'Positive ToD rating = slower boat (gets time allowance)',
      'Negative ToD rating = faster boat (gives time allowance)',
      'Falls back to base GPH ToD if specific rating unavailable'
    ]
  },
  {
    id: 'mc1w-tot',
    name: 'Standard 1 Wind ToT',
    category: 'ORC Simplified',
    type: 'ToT',
    formula: 'Corrected Time = Elapsed Time / TCF',
    description: `A simplified Time on Time system that uses a single "all conditions" rating per course type, rather than varying by wind speed. This is useful when:

- Wind conditions are uncertain or variable
- Simpler scoring is preferred
- Historical comparison across different wind conditions is desired

The ratings represent an average across all wind conditions, making them less precise but more universally applicable.`,
    variables: [
      { symbol: 'TCF', name: 'Time Correction Factor', description: 'Single-wind rating from TOT table for the course type' },
      { symbol: 'Course Type', name: 'Course Configuration', description: 'One of 6 standard ORC course types' }
    ],
    example: `Course: MOSTLY REACH
Elapsed Time: 6300 seconds
TCF (single wind): 1.0234

Corrected Time = 6300 / 1.0234 = 6156 seconds`,
    notes: [
      'Only varies by course type, not wind condition',
      'Good for clubs without wind measurement capability',
      'Less accurate than 5-wind systems in extreme conditions',
      'Falls back to base GPH ToT if specific rating unavailable'
    ]
  },
  {
    id: 'mc1w-tod',
    name: 'Standard 1 Wind ToD',
    category: 'ORC Simplified',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (ToD Rating x Distance)',
    description: `A simplified Time on Distance system using a single rating per course type regardless of wind conditions. Combines the benefits of course-specific ratings with the simplicity of wind-independent scoring.

This is often preferred for casual racing or when consistent conditions aren't guaranteed.`,
    variables: [
      { symbol: 'ToD Rating', name: 'Time on Distance Rating', description: 'Single-wind seconds per NM from TOD table for course type' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' }
    ],
    example: `Course: MOSTLY LW, Distance: 10.0 NM
Elapsed Time: 7800 seconds
ToD Rating (single wind): 52.3 seconds/NM

Time Allowance = 52.3 x 10.0 = 523 seconds
Corrected Time = 7800 - 523 = 7277 seconds`,
    notes: [
      'Simpler than 5-wind ToD but still course-specific',
      'Requires accurate course distance',
      'Falls back to base GPH ToD if specific rating unavailable',
      'Good compromise between accuracy and simplicity'
    ]
  },
  {
    id: 'legacy-4w-tot',
    name: 'Legacy 4 Winds ToT',
    category: 'ORC Legacy',
    type: 'ToT',
    formula: 'Corrected Time = Elapsed Time / TCF',
    description: `An older ORC rating format using 4 wind categories instead of the current 5. This system is maintained for backward compatibility with existing rating certificates and historical records.

The 4-wind categories (V.Light, Light, Medium, Heavy) map approximately to the 5-wind system, with the Lt/Med category being merged into Light.`,
    variables: [
      { symbol: 'TCF', name: 'Time Correction Factor', description: 'Rating from legacy 4-wind TOT table' },
      { symbol: 'Course Type', name: 'Course Configuration', description: 'One of 6 standard ORC course types' },
      { symbol: 'Wind Category (4)', name: 'Legacy Wind Condition', description: 'V.Light, Light, Medium, or Heavy' }
    ],
    example: `Course: W50/L50, Wind: Light (maps from 5-wind system)
Elapsed Time: 8100 seconds
TCF (4-wind): 1.0123

Corrected Time = 8100 / 1.0123 = 8002 seconds`,
    notes: [
      'V.Light (<5) maps to V.Light',
      'Light (5-7) and Lt/Med (7-9) both map to Light',
      'Medium (9-15) maps to Medium',
      'Heavy (>15) maps to Heavy',
      'Falls back to base GPH ToT if specific rating unavailable'
    ]
  },
  {
    id: 'legacy-4w-tod',
    name: 'Legacy 4 Winds ToD',
    category: 'ORC Legacy',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (ToD Rating x Distance)',
    description: `The Time on Distance version of the legacy 4-wind system. Uses the same wind category mapping as Legacy 4 Winds ToT.

This system is primarily used when racing against historical records or when older certificates are still in use.`,
    variables: [
      { symbol: 'ToD Rating', name: 'Time on Distance Rating', description: 'Seconds per NM from legacy 4-wind TOD table' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' },
      { symbol: 'Wind Category (4)', name: 'Legacy Wind Condition', description: 'V.Light, Light, Medium, or Heavy' }
    ],
    example: `Course: RANDOM LEG, Wind: Medium, Distance: 8.0 NM
Elapsed Time: 6000 seconds
ToD Rating (4-wind): 42.8 seconds/NM

Time Allowance = 42.8 x 8.0 = 342.4 seconds
Corrected Time = 6000 - 342.4 = 5658 seconds`,
    notes: [
      '5-wind categories are automatically mapped to 4-wind',
      'Useful for fleets transitioning from old to new systems',
      'Falls back to base GPH ToD if specific rating unavailable',
      'May be phased out in future ORC updates'
    ]
  },
  {
    id: 'phrf-benchmark',
    name: 'PHRF Benchmark',
    category: 'PHRF',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (PHRF Rating x Distance)',
    description: `The standard PHRF (Performance Handicap Racing Fleet) scoring system, using a single handicap number regardless of course type or wind conditions.

PHRF ratings are expressed as seconds per nautical mile, with higher numbers indicating slower boats. This is the most widely used handicap system in North American yacht racing.

The ORC certificate provides PHRF Benchmark ratings derived from VPP calculations, offering a consistent baseline for PHRF-style racing.`,
    variables: [
      { symbol: 'PHRF Rating', name: 'PHRF Handicap', description: 'Seconds per nautical mile (from certificate)' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' },
      { symbol: 'Time Allowance', name: 'PHRF Correction', description: 'PHRF Rating x Distance' }
    ],
    example: `PHRF Rating: 87 seconds/NM, Distance: 6.0 NM
Elapsed Time: 5400 seconds

Time Allowance = 87 x 6.0 = 522 seconds
Corrected Time = 5400 - 522 = 4878 seconds`,
    notes: [
      'Most common rating system in North America',
      'Simple single-number handicap',
      'Higher PHRF = slower boat = more time allowance',
      'Does not account for course type or wind conditions',
      'Separate ratings for Spinnaker and Non-Spinnaker'
    ]
  },
  {
    id: 'phrf-mc1w',
    name: 'PHRF Multi-Course Single Wind',
    category: 'PHRF Enhanced',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (PHRF Rating x Distance)',
    description: `An enhanced PHRF system that varies ratings by course type while maintaining PHRF's familiar seconds-per-mile format.

This provides better accuracy than standard PHRF by recognizing that different boats perform differently on windward-leeward courses versus reaching courses, without the complexity of wind-varying ratings.`,
    variables: [
      { symbol: 'PHRF Rating', name: 'Course-Specific PHRF', description: 'Seconds per NM for the specific course type' },
      { symbol: 'Course Type', name: 'Course Configuration', description: 'One of 6 standard ORC course types' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' }
    ],
    example: `Course: MOSTLY WW, Distance: 9.0 NM
Elapsed Time: 7200 seconds
PHRF Rating (for MOSTLY WW): 92 seconds/NM

Time Allowance = 92 x 9.0 = 828 seconds
Corrected Time = 7200 - 828 = 6372 seconds`,
    notes: [
      'Course-specific ratings improve accuracy over standard PHRF',
      'Still uses familiar PHRF seconds/mile format',
      'Falls back to PHRF Benchmark if course-specific rating unavailable',
      'Good bridge between simple PHRF and complex ORC systems'
    ]
  },
  {
    id: 'phrf-mc5w',
    name: 'PHRF Multi-Course 5 Winds',
    category: 'PHRF Enhanced',
    type: 'ToD',
    formula: 'Corrected Time = Elapsed Time - (PHRF Rating x Distance)',
    description: `The most sophisticated PHRF variant, varying ratings by both course type and wind condition while maintaining the PHRF seconds-per-mile format.

This combines the familiarity of PHRF scoring with the precision of ORC's multi-dimensional rating approach. It provides 30 different rating combinations (6 courses x 5 winds) per boat.`,
    variables: [
      { symbol: 'PHRF Rating', name: 'Course/Wind PHRF', description: 'Seconds per NM for specific course/wind combination' },
      { symbol: 'Course Type', name: 'Course Configuration', description: 'One of 6 standard ORC course types' },
      { symbol: 'Wind Category', name: 'Wind Condition', description: 'One of 5 standard wind categories' },
      { symbol: 'Distance', name: 'Course Distance', description: 'Total nautical miles sailed' }
    ],
    example: `Course: W60/L40, Wind: Lt/Med (7-9), Distance: 11.0 NM
Elapsed Time: 8400 seconds
PHRF Rating: 78 seconds/NM

Time Allowance = 78 x 11.0 = 858 seconds
Corrected Time = 8400 - 858 = 7542 seconds`,
    notes: [
      'Most accurate PHRF system available',
      'Accounts for both course geometry and wind conditions',
      'Falls back to PHRF Benchmark if specific rating unavailable',
      'Ideal for competitive fleets wanting PHRF format with ORC precision'
    ]
  }
];

function FormulaCard({ system, isExpanded, onToggle }: { system: RatingSystemInfo; isExpanded: boolean; onToggle: () => void }) {
  const typeColors = {
    ToT: 'bg-blue-100 text-blue-800 border-blue-200',
    ToD: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    PCS: 'bg-amber-100 text-amber-800 border-amber-200'
  };

  const categoryColors: Record<string, string> = {
    'ORC Performance Curve': 'bg-purple-50 border-purple-200',
    'ORC Benchmark': 'bg-sky-50 border-sky-200',
    'ORC Standard': 'bg-blue-50 border-blue-200',
    'ORC Simplified': 'bg-teal-50 border-teal-200',
    'ORC Legacy': 'bg-slate-50 border-slate-200',
    'PHRF': 'bg-green-50 border-green-200',
    'PHRF Enhanced': 'bg-emerald-50 border-emerald-200'
  };

  return (
    <div className={`rounded-xl border-2 overflow-hidden transition-all ${categoryColors[system.category] || 'bg-white border-slate-200'}`}>
      <button
        onClick={onToggle}
        className="w-full px-6 py-4 flex items-center justify-between hover:bg-white/50 transition"
      >
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-500" /> : <ChevronRight className="w-5 h-5 text-slate-500" />}
            <Calculator className="w-5 h-5 text-slate-600" />
          </div>
          <div className="text-left">
            <h3 className="font-semibold text-slate-800">{getSystemDisplayName(system.name)}</h3>
            <p className="text-sm text-slate-500">{system.category}</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${typeColors[system.type]}`}>
          {system.type}
        </span>
      </button>

      {isExpanded && (
        <div className="px-6 pb-6 space-y-6 border-t border-slate-200/50 pt-4">
          <div className="bg-slate-800 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Calculator className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-medium text-blue-400 uppercase tracking-wide">Formula</span>
            </div>
            <code className="text-lg font-mono text-white">{system.formula}</code>
          </div>

          <div>
            <h4 className="font-medium text-slate-700 mb-2">Description</h4>
            <p className="text-slate-600 whitespace-pre-line leading-relaxed">{system.description}</p>
          </div>

          <div>
            <h4 className="font-medium text-slate-700 mb-3">Variables</h4>
            <div className="space-y-2">
              {system.variables.map((v, i) => (
                <div key={i} className="flex items-start space-x-3 bg-white/70 rounded-lg p-3">
                  <code className="font-mono text-sm bg-slate-200 px-2 py-1 rounded text-slate-700 shrink-0">
                    {v.symbol}
                  </code>
                  <div>
                    <span className="font-medium text-slate-700">{v.name}</span>
                    <p className="text-sm text-slate-500">{v.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-medium text-slate-700 mb-2">Example Calculation</h4>
            <pre className="bg-white/70 rounded-lg p-4 text-sm font-mono text-slate-700 whitespace-pre-wrap overflow-x-auto">
              {system.example}
            </pre>
          </div>

          <div>
            <h4 className="font-medium text-slate-700 mb-2 flex items-center space-x-2">
              <Info className="w-4 h-4" />
              <span>Important Notes</span>
            </h4>
            <ul className="space-y-1">
              {system.notes.map((note, i) => (
                <li key={i} className="flex items-start space-x-2 text-sm text-slate-600">
                  <span className="text-slate-400 mt-1">-</span>
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FormulasPage() {
  const [expandedSystems, setExpandedSystems] = useState<Set<string>>(new Set(['pcs']));
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  const toggleSystem = (id: string) => {
    setExpandedSystems(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSystems(new Set(RATING_SYSTEMS_INFO.map(s => s.id)));
  };

  const collapseAll = () => {
    setExpandedSystems(new Set());
  };

  const categories = [...new Set(RATING_SYSTEMS_INFO.map(s => s.category))];
  const types = [...new Set(RATING_SYSTEMS_INFO.map(s => s.type))];

  const filteredSystems = RATING_SYSTEMS_INFO.filter(s => {
    if (filterCategory !== 'all' && s.category !== filterCategory) return false;
    if (filterType !== 'all' && s.type !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Rating System Formulas</h1>
          <p className="text-slate-500 mt-1">Complete documentation of all 14 supported scoring methods</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Understanding Rating Systems</h2>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <span className="font-medium text-slate-700">Time on Time (ToT)</span>
            </div>
            <p className="text-sm text-slate-500 pl-5">
              Divides elapsed time by a correction factor. Faster boats have higher factors.
              Result is independent of course distance.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
              <span className="font-medium text-slate-700">Time on Distance (ToD)</span>
            </div>
            <p className="text-sm text-slate-500 pl-5">
              Subtracts a time allowance based on distance sailed. Slower boats get more seconds per mile.
              Requires accurate course distance.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-amber-500"></div>
              <span className="font-medium text-slate-700">Performance Curve (PCS)</span>
            </div>
            <p className="text-sm text-slate-500 pl-5">
              Uses full polar performance curves. Automatically determines scoring wind from fleet performance.
              Most sophisticated method.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100">
          <h3 className="font-medium text-slate-700 mb-3">Course Types</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'].map(course => (
              <div key={course} className="bg-slate-50 rounded-lg px-3 py-2 text-center">
                <span className="text-sm font-medium text-slate-600">{course}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100">
          <h3 className="font-medium text-slate-700 mb-3">Wind Categories (5-Wind System)</h3>
          <div className="flex flex-wrap gap-3">
            {[
              { name: 'V.Light', range: '<5 kts', color: 'bg-sky-100 text-sky-700' },
              { name: 'Light', range: '5-7 kts', color: 'bg-blue-100 text-blue-700' },
              { name: 'Lt/Med', range: '7-9 kts', color: 'bg-teal-100 text-teal-700' },
              { name: 'Medium', range: '9-15 kts', color: 'bg-green-100 text-green-700' },
              { name: 'Heavy', range: '>15 kts', color: 'bg-slate-100 text-slate-700' }
            ].map(wind => (
              <div key={wind.name} className={`${wind.color} rounded-lg px-4 py-2`}>
                <span className="font-medium">{wind.name}</span>
                <span className="text-xs ml-2 opacity-75">({wind.range})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <Wind className="w-4 h-4 text-slate-400" />
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <Ruler className="w-4 h-4 text-slate-400" />
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Types</option>
              {types.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={expandAll}
            className="px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition"
          >
            Collapse All
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {filteredSystems.map(system => (
          <FormulaCard
            key={system.id}
            system={system}
            isExpanded={expandedSystems.has(system.id)}
            onToggle={() => toggleSystem(system.id)}
          />
        ))}
      </div>

      <div className="bg-slate-800 rounded-xl p-6 text-white">
        <div className="flex items-start space-x-4">
          <Clock className="w-6 h-6 text-blue-400 shrink-0 mt-1" />
          <div>
            <h3 className="font-semibold text-lg mb-2">Quick Reference: Choosing a Rating System</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-slate-300">
              <div>
                <p className="text-white font-medium mb-1">For Maximum Accuracy:</p>
                <p>Use PCS Indexed Wind or Standard 5 Winds systems. These account for course geometry and wind conditions.</p>
              </div>
              <div>
                <p className="text-white font-medium mb-1">For Simplicity:</p>
                <p>Use Benchmark systems or PHRF Benchmark. Single rating makes scoring straightforward.</p>
              </div>
              <div>
                <p className="text-white font-medium mb-1">When Distance is Uncertain:</p>
                <p>Use Time on Time (ToT) systems. They don't require precise course distance measurement.</p>
              </div>
              <div>
                <p className="text-white font-medium mb-1">For PHRF Fleet Compatibility:</p>
                <p>Use PHRF systems. ORC-derived ratings in familiar PHRF format.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
