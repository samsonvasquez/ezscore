import * as pdfjsLib from 'pdfjs-dist';
import type { BoatInsert } from './types';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface ParsedCertificate {
  boatData: Partial<BoatInsert>;
  rawText: string;
}

export async function parsePDFCertificate(file: File): Promise<ParsedCertificate> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();

    // Preserve structure by joining with spaces and detecting line breaks
    let lastY = -1;
    const pageText = textContent.items
      .map((item: any) => {
        const currentY = item.transform[5];
        const text = item.str;

        // If Y position changed significantly, add a line break
        if (lastY !== -1 && Math.abs(currentY - lastY) > 5) {
          lastY = currentY;
          return '\n' + text;
        }

        lastY = currentY;
        return text;
      })
      .join(' ');
    fullText += pageText + '\n';
  }

  const boatData = extractBoatData(fullText);

  return {
    boatData,
    rawText: fullText
  };
}

function extractBoatData(text: string): Partial<BoatInsert> {
  const data: Partial<BoatInsert> = {
    certificate_number: '',
    class: '',
    sail_number: '',
    boat_name: '',
    owner_name: '',
    configuration: '',
    cert_group: '',
    builder: '',
    pcs_ratings_spin: {},
    pcs_ratings_nonspin: {},
    polar_allowances_spin: {},
    polar_allowances_nonspin: {},
    legacy_4winds_spin: {},
    legacy_4winds_nonspin: {},
    standard_5winds_spin: {},
    standard_5winds_nonspin: {},
    standard_single_wind_spin: {},
    standard_single_wind_nonspin: {},
    phrf_single_wind_spin: {},
    phrf_single_wind_nonspin: {},
    phrf_5winds_spin: {},
    phrf_5winds_nonspin: {},
    raw_certificate_data: {}
  };

  // Extract basic info - handle multiple spaces (certificate numbers can include hyphens like EZ11668-1)
  data.certificate_number = extractValue(text, /Certificate\s*#:\s*([A-Z0-9-]+)/i);
  data.cert_group = extractValue(text, /Cert\s+Group:\s*([^\n]+?)(?=\s+Comment:|$)/i);

  // Extract class - format is "Class: J/105" or "Class: C&C 41"
  data.class = extractValue(text, /Class:\s*([^\n]+?)(?=\s+Configuration:|$)/i);

  data.configuration = extractValue(text, /Configuration:\s*([^\n\s]*)/i);
  data.sail_number = extractValue(text, /Sail\s+Number:\s*(\d+)/i);
  data.year_built = extractNumber(text, /Year\s+Built:\s*(\d+)/i);
  data.builder = extractValue(text, /Builder:\s*([^\n]+?)(?=\s+Owner|\s+Certificate|$)/i);

  // Extract owner name - capture full name including first and last
  const ownerMatch = text.match(/Owner\(s\):\s*([^\n]+?)(?=\s+Certificate)/i);
  if (ownerMatch) {
    data.owner_name = ownerMatch[1].trim();
  } else {
    // Fallback: just get everything on the same line
    const ownerFallback = text.match(/Owner\(s\):\s*([^\n]+)/i);
    if (ownerFallback) {
      data.owner_name = ownerFallback[1].trim();
    }
  }

  data.valid_year = extractNumber(text, /Valid\s+Year:\s*(\d+)/i);

  const issueDate = extractValue(text, /Issue\s+Date:\s*([\d-]+)/i);
  if (issueDate) data.issue_date = issueDate;

  const expDate = extractValue(text, /Exp\.?\s*Date:\s*([\d-]+)/i);
  if (expDate) data.exp_date = expDate;

  // Extract boat name - look for pattern like "Aurora - 105 C&C 41"
  const boatNameMatch = text.match(/\n\s*([A-Za-z][A-Za-z\s]+?)\s+-\s+\d+\s+/);
  if (boatNameMatch) {
    data.boat_name = boatNameMatch[1].trim();
  }

  data.loa = extractNumber(text, /LOA:\s*([\d.]+)\s*ft/i);
  data.lwl = extractNumber(text, /LWL:\s*([\d.]+)\s*ft/i);
  data.rated_length = extractNumber(text, /Rated\s+Length:\s*([\d.]+)\s*ft/i);
  data.beam_max = extractNumber(text, /Beam\s+Max:\s*([\d.]+)\s*ft/i);
  data.draft = extractNumber(text, /Draft:\s*([\d.]+)\s*ft/i);
  data.disp_empty = extractNumber(text, /Disp\s+Empty:\s*([\d.]+)\s*lbs/i);
  data.disp_sailing = extractNumber(text, /Disp\s+Sailing:\s*([\d.]+)\s*lbs/i);
  data.crew_weight = extractNumber(text, /Crew:\s*([\d.]+)\s*lbs/i);

  const spinMatch = text.match(/Spinnaker\s+GPH:\s*([\d.]+)\s*\/\s*([\d.]+)\s+IR#:\s*([\d.]+)\s*\/\s*([\d.]+)\s+PHRF\s+BM:\s*([\d.]+)/i);
  if (spinMatch) {
    data.gph_spin_tot = parseFloat(spinMatch[1]);
    data.gph_spin_tod = parseFloat(spinMatch[2]);
    data.ir_spin_tot = parseFloat(spinMatch[3]);
    data.ir_spin_tod = parseFloat(spinMatch[4]);
    data.phrf_spin_bm = parseFloat(spinMatch[5]);
  }

  const nonSpinMatch = text.match(/Non-Spin\s+GPH:\s*([\d.]+)\s*\/\s*([\d.]+)\s+IR#:\s*([\d.]+)\s*\/\s*([\d.]+)\s+PHRF\s+BM:\s*([\d.]+)/i);
  if (nonSpinMatch) {
    data.gph_nonspin_tot = parseFloat(nonSpinMatch[1]);
    data.gph_nonspin_tod = parseFloat(nonSpinMatch[2]);
    data.ir_nonspin_tot = parseFloat(nonSpinMatch[3]);
    data.ir_nonspin_tod = parseFloat(nonSpinMatch[4]);
    data.phrf_nonspin_bm = parseFloat(nonSpinMatch[5]);
  }

  data.pcs_ratings_spin = extractPCSRatings(text, 'Spinnaker');
  data.pcs_ratings_nonspin = extractPCSRatings(text, 'Non-Spinnaker');

  data.polar_allowances_spin = extractPolarAllowances(text, 'Spinnaker');
  data.polar_allowances_nonspin = extractPolarAllowances(text, 'Non-Spinnaker');

  data.legacy_4winds_spin = extractLegacy4Winds(text, 'Spinnaker');
  data.legacy_4winds_nonspin = extractLegacy4Winds(text, 'Non-Spinnaker');

  data.standard_5winds_spin = extractStandard5Winds(text, 'Spinnaker');
  data.standard_5winds_nonspin = extractStandard5Winds(text, 'Non-Spinnaker');

  data.standard_single_wind_spin = extractStandardSingleWind(text, 'Spinnaker');
  data.standard_single_wind_nonspin = extractStandardSingleWind(text, 'Non-Spinnaker');

  data.phrf_5winds_spin = extractPHRF5Winds(text, 'Spinnaker');
  data.phrf_5winds_nonspin = extractPHRF5Winds(text, 'Non-Spinnaker');

  data.phrf_single_wind_spin = extractPHRFSingleWind(text, 'Spinnaker');
  data.phrf_single_wind_nonspin = extractPHRFSingleWind(text, 'Non-Spinnaker');

  data.raw_certificate_data = { fullText: text };

  return data;
}

function extractValue(text: string, pattern: RegExp): string {
  const match = text.match(pattern);
  return match ? match[1].trim() : '';
}

function extractNumber(text: string, pattern: RegExp): number | null {
  const match = text.match(pattern);
  return match ? parseFloat(match[1]) : null;
}

function extractPCSRatings(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {};
  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];
  const winds = ['4', '6', '8', '10', '12', '16', '20', '24'];

  // Find all PCS Ratings sections
  const pcsRatingsRegex = /PCS\s+Ratings[\s\S]*?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(pcsRatingsRegex)];

  // First match is Spinnaker, second is Non-Spinnaker
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    ratings[course] = {};
    // Match numbers with optional commas
    const courseRegex = new RegExp(course.replace(/\//g, '\\/') + '\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)', 'i');
    const match = sectionText.match(courseRegex);

    if (match) {
      winds.forEach((wind, index) => {
        const value = parseFloat(match[index + 1].replace(/,/g, ''));
        if (!isNaN(value) && value > 0) {
          ratings[course][`${wind}_kts`] = value;
        }
      });
    }
  });

  return ratings;
}

function extractPolarAllowances(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const allowances: Record<string, any> = {};
  const twaAngles = ['52°', '60°', '75°', '90°', '110°', '120°', '135°', '150°', '165°', 'Beat VMG', 'Run VMG'];
  const winds = ['4', '6', '8', '10', '12', '16', '20', '24'];

  // Find all Polar Time Allowances sections
  const polarRegex = /Polar\s+Time\s+Allowances[\s\S]*?Opt\s+Beat\s+Angle[\s\S]*?Opt\s+Run\s+Angle\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(polarRegex)];

  // First match is Spinnaker, second is Non-Spinnaker
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return allowances;

  const sectionText = matches[sectionIndex][0];

  twaAngles.forEach(angle => {
    allowances[angle] = {};
    const anglePattern = angle.replace(/°/g, '°');
    const angleRegex = new RegExp(anglePattern.replace(/\//g, '\\/') + '\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)\\s+([\\d,]+\\.\\d+)', 'i');
    const match = sectionText.match(angleRegex);

    if (match) {
      winds.forEach((wind, index) => {
        const value = parseFloat(match[index + 1].replace(/,/g, ''));
        if (!isNaN(value) && value >= 0) {
          allowances[angle][`${wind}_kts`] = value;
        }
      });
    }
  });

  return allowances;
}

function extractLegacy4Winds(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {
    TOT: {},
    TOD: {}
  };

  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];
  const winds = ['V.Light', 'Light', 'Medium', 'Heavy'];

  // Find all Legacy 4 Winds sections
  const legacyRegex = /Legacy\s+4\s+Winds[\s\S]*?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(legacyRegex)];

  // First match is Spinnaker, second is Non-Spinnaker
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    ratings.TOT[course] = {};
    ratings.TOD[course] = {};

    // Match 8 numbers in GROUPED format: 4 TOT values then 4 TOD values
    // TOT values (decimals): V.Light, Light, Medium, Heavy
    // TOD values (integers): V.Light, Light, Medium, Heavy
    const courseRegex = new RegExp(course.replace(/\//g, '\\/') + '\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d,]+\\.?\\d*)\\s+([\\d,]+\\.?\\d*)\\s+([\\d,]+\\.?\\d*)\\s+([\\d,]+\\.?\\d*)', 'i');
    const match = sectionText.match(courseRegex);

    if (match) {
      winds.forEach((wind, index) => {
        // Certificate format is GROUPED: first 4 are TOT (positions 1-4), next 4 are TOD (positions 5-8)
        const totValue = parseFloat(match[index + 1].replace(/,/g, ''));
        const todValue = parseFloat(match[index + 5].replace(/,/g, ''));

        ratings.TOT[course][wind] = totValue;
        ratings.TOD[course][wind] = todValue;
      });
    }
  });

  return ratings;
}

function extractStandard5Winds(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {
    TOT: {},
    TOD: {}
  };

  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];
  const winds = ['V.Light', 'Light', 'Lt/Med', 'Medium', 'Heavy'];

  // Find all Standard 5 Winds sections
  const standardRegex = /Standard\s+5\s+Winds[\s\S]*?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(standardRegex)];

  // First match is Spinnaker, second is Non-Spinnaker
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    ratings.TOT[course] = {};
    ratings.TOD[course] = {};

    // Match 10 numbers in grouped format: 5 TOT values (decimals), then 5 TOD values (integers)
    const courseRegex = new RegExp(course.replace(/\//g, '\\/') + '\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d,.]+)\\s+([\\d,.]+)\\s+([\\d,.]+)\\s+([\\d,.]+)\\s+([\\d,.]+)', 'i');
    const match = sectionText.match(courseRegex);

    if (match) {
      winds.forEach((wind, index) => {
        // Certificate format: First 5 are TOT (decimals), next 5 are TOD (integers with commas)
        const totValue = parseFloat(match[index + 1]);
        const todValue = parseFloat(match[index + 6].replace(/,/g, ''));

        ratings.TOT[course][wind] = totValue;
        ratings.TOD[course][wind] = todValue;
      });
    }
  });

  return ratings;
}

function extractStandardSingleWind(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {
    TOT: {},
    TOD: {}
  };

  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];

  // Find all Standard Single Wind sections - more flexible regex
  const singleWindRegex = /Standard\s+Single\s+Wind[\s\S]*?(?:Course[\s\S]*?)?(?:TOT[\s\S]*?TOD[\s\S]*?)?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH[\s\S]*?(?=PHRF|Legacy|Standard|$)/gi;
  const matches = [...text.matchAll(singleWindRegex)];

  // First match is Spinnaker, second is Non-Spinnaker
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    // Match 2 numbers: TOT value (decimal) first, then TOD value (integer)
    const courseRegex = new RegExp(course.replace(/\//g, '\\/') + '\\s+([\\d,.]+)\\s+([\\d,.]+)', 'i');
    const match = sectionText.match(courseRegex);

    if (match) {
      const totValue = parseFloat(match[1].replace(/,/g, ''));
      const todValue = parseFloat(match[2].replace(/,/g, ''));

      if (!isNaN(todValue) && !isNaN(totValue)) {
        ratings.TOT[course] = totValue;
        ratings.TOD[course] = todValue;
      }
    }
  });

  return ratings;
}

function extractPHRF5Winds(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {};
  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];
  const winds = ['V.Light', 'Light', 'Lt/Med', 'Medium', 'Heavy'];

  // Find all PHRF 5 Winds sections
  const phrf5WindsRegex = /PHRF\s+5\s+Winds[\s\S]*?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(phrf5WindsRegex)];

  // Spinnaker is first, Non-Spinnaker is second
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    ratings[course] = {};
    const courseRegex = new RegExp(course.replace(/\//g, '\\/') + '\\s+(-?[\\d,.]+)\\s+(-?[\\d,.]+)\\s+(-?[\\d,.]+)\\s+(-?[\\d,.]+)\\s+(-?[\\d,.]+)', 'i');
    const match = sectionText.match(courseRegex);

    if (match) {
      winds.forEach((wind, index) => {
        ratings[course][wind] = parseFloat(match[index + 1].replace(/,/g, ''));
      });
    }
  });

  return ratings;
}

function extractPHRFSingleWind(text: string, section: 'Spinnaker' | 'Non-Spinnaker'): Record<string, any> {
  const ratings: Record<string, any> = {};
  const courseTypes = ['RANDOM LEG', 'W50/L50', 'W60/L40', 'MOSTLY WW', 'MOSTLY LW', 'MOSTLY REACH'];

  // Find all PHRF Single Wind sections
  const phrfSingleWindRegex = /PHRF\s+Single\s+Wind[\s\S]*?RANDOM\s+LEG[\s\S]*?MOSTLY\s+REACH\s+([\d,.\s]+)/gi;
  const matches = [...text.matchAll(phrfSingleWindRegex)];

  // Spinnaker is first, Non-Spinnaker is second
  const sectionIndex = section === 'Spinnaker' ? 0 : 1;
  if (!matches[sectionIndex]) return ratings;

  const sectionText = matches[sectionIndex][0];

  courseTypes.forEach(course => {
    const match = sectionText.match(new RegExp(course.replace(/\//g, '\\/') + '\\s+(-?[\\d,.]+)', 'i'));
    if (match) {
      ratings[course] = parseFloat(match[1].replace(/,/g, ''));
    }
  });

  return ratings;
}
