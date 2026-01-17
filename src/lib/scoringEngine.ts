import type { Boat, Race, RaceEntry } from './types';
import { RATING_SYSTEMS } from './types';

export interface ScoringInput {
  boat: Boat;
  race: Race;
  entry: RaceEntry;
  isGhost?: boolean;
  ghostImpliedWind?: number;
  legacyFormat?: string;
}

export interface ScoringResult {
  rating_system: string;
  corrected_seconds: number;
  rating_used: string | null;
  position?: number;
  boat_id: string;
  entry_id: string;
  isGhost?: boolean;
}

interface CorrectedTimeResult {
  corrected: number;
  rating: string | null;
  validationWarning?: string;
}

function validateRatingForFormula(rating: number | null | undefined, formulaType: 'ToT' | 'ToD', systemName: string): { isValid: boolean; warning?: string } {
  if (!rating || rating === 0 || isNaN(rating)) {
    return { isValid: true };
  }

  if (systemName.includes('Legacy 4 Winds')) {
    return { isValid: true };
  }

  if (systemName.includes('Standard 1 Wind ToD')) {
    return { isValid: true };
  }

  if (systemName.includes('Standard 5 Winds ToD')) {
    return { isValid: true };
  }

  if (formulaType === 'ToT') {
    if (rating > 2 || rating < 0.1) {
      return {
        isValid: false,
        warning: `CRITICAL: ${systemName}: Rating ${rating.toFixed(1)} looks like a ToD value (seconds-per-mile) but ToT formula (multiplication) expects decimal ~0.5-2.0. This will produce incorrect corrected times. Check boat certificate data.`
      };
    }
  } else if (formulaType === 'ToD') {
    if (rating < 2 || rating > 10000) {
      return {
        isValid: false,
        warning: `WARNING: ${systemName}: Rating ${rating.toFixed(4)} looks like a ToT decimal but ToD formula expects integer seconds-per-mile ~30-1000. Results may be incorrect.`
      };
    }
  }

  return { isValid: true };
}

function normalizeWindCategory(windCategory: string): string {
  return windCategory.replace(/\s*\([^)]*\)/g, '').trim();
}

function validateStartTimeConsistency(inputs: ScoringInput[]): string[] {
  const warnings: string[] = [];
  if (inputs.length < 2) return warnings;

  const race = inputs[0].race;
  if (!race.actual_start) return warnings;

  const startTime = new Date(race.actual_start).getTime();
  const offsets: { boat: any; offset: number }[] = [];

  for (const input of inputs) {
    if (!input.entry.finish_time || !input.entry.elapsed_seconds) continue;

    const finishTime = new Date(input.entry.finish_time).getTime();
    const expectedElapsed = Math.round((finishTime - startTime) / 1000);
    const actualElapsed = input.entry.elapsed_seconds;
    const offset = expectedElapsed - actualElapsed;

    offsets.push({ boat: input.boat, offset });
  }

  if (offsets.length === 0) return warnings;

  const offsetValues = offsets.map(o => o.offset);
  const minOffset = Math.min(...offsetValues);
  const maxOffset = Math.max(...offsetValues);
  const offsetRange = maxOffset - minOffset;

  if (offsetRange <= 60) {
    return warnings;
  }

  const discrepancies: string[] = [];
  for (const { boat, offset } of offsets) {
    if (Math.abs(offset) > 60) {
      const minutes = Math.abs(offset) / 60;
      discrepancies.push(
        `${boat.class} (#${boat.sail_number}): ${Math.abs(offset)}s difference (${minutes.toFixed(1)} min). Start time mismatch suspected.`
      );
    }
  }

  if (discrepancies.length > 0) {
    const warning = `START TIME DISCREPANCY WARNING: ${discrepancies.length} boat(s) show inconsistent elapsed times:\n${discrepancies.join('\n')}\n\nThis suggests the start time (${new Date(race.actual_start).toLocaleTimeString()}) may not match how elapsed times were calculated.\n\nPlease verify the start time and elapsed times are correct. If this warning persists, you may need to re-enter the race data.`;
    warnings.push(warning);
    console.warn(warning);
  }

  return warnings;
}

export let lastScoringWarnings: string[] = [];

export function scoreAllSystems(inputs: ScoringInput[]): Map<string, ScoringResult[]> {
  const allResults = new Map<string, ScoringResult[]>();
  const finishedInputs = inputs.filter(i => i.entry.elapsed_seconds && i.entry.status === 'finished');

  lastScoringWarnings = validateStartTimeConsistency(finishedInputs);

  RATING_SYSTEMS.forEach(system => {
    let systemResults: ScoringResult[];

    if (system === 'PCS Indexed Wind') {
      systemResults = scorePCSFleet(finishedInputs);
    } else {
      systemResults = finishedInputs.map(input => {
        const result = calculateCorrectedTime(input, system, finishedInputs);
        return {
          rating_system: system,
          corrected_seconds: result.corrected,
          rating_used: result.rating,
          boat_id: input.boat.id,
          entry_id: input.entry.id,
          isGhost: input.isGhost
        };
      });
    }

    const nonGhostResults = systemResults.filter(r => !r.isGhost);

    if (system !== 'PCS Indexed Wind') {
      nonGhostResults.sort((a, b) => a.corrected_seconds - b.corrected_seconds);
    }

    nonGhostResults.forEach((result, index) => {
      result.position = index + 1;
    });

    allResults.set(system, nonGhostResults);
  });

  return allResults;
}

function calculateCorrectedTime(input: ScoringInput, system: string, allInputs: ScoringInput[]): CorrectedTimeResult {
  const { boat, race, entry } = input;
  const elapsed = entry.elapsed_seconds!;
  const courseType = race.course_type;
  const usesSpinnaker = race.uses_spinnaker;
  const distance = race.course_distance;
  const windCategory = race.wind_category;
  const wind4Category = system.includes('Legacy 4 Winds') && race.wind_category_4winds ? race.wind_category_4winds : windCategory;

  const scratchBoatRating = calculateScratchBoatRating(race, courseType, windCategory, usesSpinnaker, system);

  switch (system) {
    case 'Benchmark GPH ToT':
      return calculateToT_GPH(elapsed, boat, courseType, windCategory, usesSpinnaker);

    case 'Benchmark GPH ToD':
      return calculateToD_GPH(elapsed, boat, courseType, windCategory, distance, usesSpinnaker, scratchBoatRating);

    case 'Benchmark IR# ToT':
      return calculateToT_IR(elapsed, boat, courseType, windCategory, usesSpinnaker);

    case 'Benchmark IR# ToD':
      return calculateToD_IR(elapsed, boat, courseType, windCategory, distance, usesSpinnaker, scratchBoatRating);

    case 'Standard 5 Winds ToT':
      return calculateStandard5WindsToT(elapsed, boat, courseType, windCategory, usesSpinnaker);

    case 'Standard 5 Winds ToD':
      return calculateStandard5WindsToD(elapsed, boat, courseType, windCategory, distance, usesSpinnaker, scratchBoatRating);

    case 'Standard 1 Wind ToT':
      return calculateSingleWindToT(elapsed, boat, courseType, usesSpinnaker);

    case 'Standard 1 Wind ToD':
      return calculateSingleWindToD(elapsed, boat, courseType, distance, usesSpinnaker, scratchBoatRating);

    case 'Legacy 4 Winds ToT':
      return calculateLegacy4WindToT(elapsed, boat, courseType, wind4Category, usesSpinnaker);

    case 'Legacy 4 Winds ToD':
      return calculateLegacy4WindToD(elapsed, boat, courseType, wind4Category, distance, usesSpinnaker, scratchBoatRating);

    case 'PHRF Benchmark':
      return calculatePHRFBenchmark(elapsed, boat, distance, usesSpinnaker);

    case 'PHRF Multi-Course Single Wind':
      return calculatePHRFSingleWind(elapsed, boat, courseType, distance, usesSpinnaker);

    case 'PHRF Multi-Course 5 Winds':
      return calculatePHRF5Winds(elapsed, boat, courseType, windCategory, distance, usesSpinnaker);

    default:
      return { corrected: elapsed, rating: null };
  }
}

export const PCS_WIND_SPEEDS = [4, 6, 8, 10, 12, 16, 20, 24];
export const PCS_MIN_WIND = 6;
export const PCS_MAX_WIND = 20;

function calculateScratchBoatRating(race: Race, courseType: string, windCategory: string, usesSpinnaker: boolean, system: string): number | null {
  if (!race.scratch_boat) {
    return null;
  }

  const boat = race.scratch_boat;
  let rating: number | null = null;

  if (system.includes('Benchmark GPH ToD')) {
    const rawValue = usesSpinnaker ? boat.gph_spin_tod : boat.gph_nonspin_tod;
    if (rawValue !== null && rawValue !== undefined) {
      const numValue = Number(rawValue);
      if (!isNaN(numValue) && numValue > 0) {
        rating = numValue;
      }
    }

  } else if (system.includes('Benchmark IR# ToD')) {
    const rawValue = usesSpinnaker ? boat.ir_spin_tod : boat.ir_nonspin_tod;
    if (rawValue !== null && rawValue !== undefined) {
      const numValue = Number(rawValue);
      if (!isNaN(numValue) && numValue > 0) {
        rating = numValue;
      }
    }

  } else if (system.includes('Standard 5 Winds ToD')) {
    const data = usesSpinnaker ? boat.standard_5winds_spin : boat.standard_5winds_nonspin;
    const normalizedWind = normalizeWindCategory(windCategory);
    const rawValue = data?.TOD?.[courseType]?.[normalizedWind];
    if (rawValue !== null && rawValue !== undefined) {
      const numValue = Number(rawValue);
      if (!isNaN(numValue) && numValue > 0) {
        rating = numValue;
      }
    }

  } else if (system.includes('Standard 1 Wind ToD')) {
    const data = usesSpinnaker ? boat.standard_single_wind_spin : boat.standard_single_wind_nonspin;
    const rawValue = data?.TOD?.[courseType];
    if (rawValue !== null && rawValue !== undefined) {
      const numValue = Number(rawValue);
      if (!isNaN(numValue) && numValue > 0) {
        rating = numValue;
      }
    }

  } else if (system.includes('Legacy 4 Winds ToD')) {
    const data = usesSpinnaker ? boat.legacy_4winds_spin : boat.legacy_4winds_nonspin;
    const wind4Cat = race.wind_category_4winds || mapTo4WindCategory(windCategory);
    const rawValue = data?.TOD?.[courseType]?.[wind4Cat];
    if (rawValue !== null && rawValue !== undefined) {
      const numValue = Number(rawValue);
      if (!isNaN(numValue) && numValue > 0) {
        rating = numValue;
      }
    }

  }

  return rating;
}

function scorePCSFleet(inputs: ScoringInput[]): ScoringResult[] {
  if (inputs.length === 0) return [];

  const race = inputs[0].race;
  const distance = race.course_distance;
  const courseType = race.course_type;
  const usesSpinnaker = race.uses_spinnaker;

  interface BoatPCSData {
    input: ScoringInput;
    impliedWind: number;
    actualSecPerNM: number;
    isScratchBoat: boolean;
    isGhost: boolean;
  }

  const boatData: BoatPCSData[] = [];

  for (const input of inputs) {
    const pcsData = usesSpinnaker ? input.boat.pcs_ratings_spin : input.boat.pcs_ratings_nonspin;
    const courseRating = pcsData?.[courseType];

    if (!courseRating || !input.entry.elapsed_seconds) continue;

    const actualSecPerNM = input.entry.elapsed_seconds / distance;
    const impliedWind = input.ghostImpliedWind ?? calculateImpliedWind(actualSecPerNM, courseRating);

    const boatInfo: BoatPCSData = { input, impliedWind, actualSecPerNM, isScratchBoat: false, isGhost: false };
    boatData.push(boatInfo);
  }

  if (boatData.length === 0) {
    return inputs.map(input => ({
      rating_system: 'PCS',
      corrected_seconds: input.entry.elapsed_seconds!,
      rating_used: 'No PCS data',
      boat_id: input.boat.id,
      entry_id: input.entry.id,
      isGhost: input.isGhost
    }));
  }

  let scratchBoat = boatData.find(b => b.input.boat.id === race.scratch_boat_id);

  if (!scratchBoat) {
    scratchBoat = boatData.reduce((max, current) =>
      current.impliedWind > max.impliedWind ? current : max
    );
  }

  scratchBoat.isScratchBoat = true;
  const scratchBoatIWS = scratchBoat.impliedWind;

  const hasOverride = race.pcs_indexed_wind !== null && race.pcs_indexed_wind !== undefined;
  let indexedWind = hasOverride
    ? race.pcs_indexed_wind!
    : scratchBoatIWS;

  if (indexedWind <= 0 || isNaN(indexedWind)) {
    indexedWind = 10;
  }

  boatData.sort((a, b) => b.impliedWind - a.impliedWind);

  const results: ScoringResult[] = [];

  for (const data of boatData) {
    if (indexedWind === 0 || data.impliedWind === 0) {
      results.push({
        rating_system: 'PCS',
        corrected_seconds: data.input.entry.elapsed_seconds!,
        rating_used: 'Invalid IWS (zero)',
        boat_id: data.input.boat.id,
        entry_id: data.input.entry.id,
        isGhost: data.input.isGhost
      });
      continue;
    }

    const correctedTime = Math.round(data.input.entry.elapsed_seconds! * (indexedWind / data.impliedWind));

    results.push({
      rating_system: 'PCS',
      corrected_seconds: correctedTime,
      rating_used: `IWS: ${data.impliedWind.toFixed(2)} kts` + (data.isScratchBoat ? ' (Scratch Boat)' : '') + (hasOverride ? ` (IdxW: ${indexedWind.toFixed(1)} override)` : ''),
      boat_id: data.input.boat.id,
      entry_id: data.input.entry.id,
      isGhost: data.input.isGhost
    });
  }

  for (const input of inputs) {
    if (!boatData.find(b => b.input.boat.id === input.boat.id)) {
      results.push({
        rating_system: 'PCS',
        corrected_seconds: input.entry.elapsed_seconds! + 999999,
        rating_used: 'No PCS data',
        boat_id: input.boat.id,
        entry_id: input.entry.id,
        isGhost: input.isGhost
      });
    }
  }

  return results;
}

function calculateImpliedWind(actualSecPerNM: number, courseRating: Record<string, number>): number {
  const ratingAtWind: { wind: number; secPerNM: number }[] = [];

  for (const windSpeed of PCS_WIND_SPEEDS) {
    const windKey = `${windSpeed}_kts`;
    const secPerNM = courseRating[windKey];
    if (secPerNM && secPerNM > 0) {
      ratingAtWind.push({ wind: windSpeed, secPerNM });
    }
  }

  if (ratingAtWind.length === 0) return 10;

  ratingAtWind.sort((a, b) => b.secPerNM - a.secPerNM);

  if (actualSecPerNM >= ratingAtWind[0].secPerNM) {
    return ratingAtWind[0].wind;
  }

  const fastest = ratingAtWind[ratingAtWind.length - 1];
  if (actualSecPerNM <= fastest.secPerNM) {
    if (ratingAtWind.length >= 2) {
      const secondFastest = ratingAtWind[ratingAtWind.length - 2];
      const fraction = (fastest.secPerNM - actualSecPerNM) / (fastest.secPerNM - secondFastest.secPerNM);
      return fastest.wind + fraction * (secondFastest.wind - fastest.wind);
    }
    return fastest.wind;
  }

  for (let i = 0; i < ratingAtWind.length - 1; i++) {
    const lower = ratingAtWind[i];
    const upper = ratingAtWind[i + 1];

    if (actualSecPerNM <= lower.secPerNM && actualSecPerNM >= upper.secPerNM) {
      const fraction = (lower.secPerNM - actualSecPerNM) / (lower.secPerNM - upper.secPerNM);
      return lower.wind + fraction * (upper.wind - lower.wind);
    }
  }

  let closest = ratingAtWind[0];
  let closestDiff = Math.abs(actualSecPerNM - closest.secPerNM);

  for (const r of ratingAtWind) {
    const diff = Math.abs(actualSecPerNM - r.secPerNM);
    if (diff < closestDiff) {
      closest = r;
      closestDiff = diff;
    }
  }

  return closest.wind;
}

function interpolateRating(courseRating: Record<string, number>, windSpeed: number): number {
  for (const ws of PCS_WIND_SPEEDS) {
    if (Math.abs(windSpeed - ws) < 0.01) {
      const key = `${ws}_kts`;
      if (courseRating[key]) return courseRating[key];
    }
  }

  let lowerWind: number | null = null;
  let upperWind: number | null = null;

  for (let i = 0; i < PCS_WIND_SPEEDS.length - 1; i++) {
    if (windSpeed >= PCS_WIND_SPEEDS[i] && windSpeed <= PCS_WIND_SPEEDS[i + 1]) {
      lowerWind = PCS_WIND_SPEEDS[i];
      upperWind = PCS_WIND_SPEEDS[i + 1];
      break;
    }
  }

  if (lowerWind === null || upperWind === null) {
    if (windSpeed < PCS_WIND_SPEEDS[0]) {
      return courseRating[`${PCS_WIND_SPEEDS[0]}_kts`] || 0;
    }
    return courseRating[`${PCS_WIND_SPEEDS[PCS_WIND_SPEEDS.length - 1]}_kts`] || 0;
  }

  const lowerKey = `${lowerWind}_kts`;
  const upperKey = `${upperWind}_kts`;
  const lowerRating = courseRating[lowerKey];
  const upperRating = courseRating[upperKey];

  if (!lowerRating || !upperRating) {
    return lowerRating || upperRating || 0;
  }

  const fraction = (windSpeed - lowerWind) / (upperWind - lowerWind);
  return lowerRating + fraction * (upperRating - lowerRating);
}

export function calculateElapsedTimeForWind(
  boat: Boat,
  courseType: string,
  windSpeed: number,
  distance: number,
  usesSpinnaker: boolean
): number | null {
  const pcsData = usesSpinnaker ? boat.pcs_ratings_spin : boat.pcs_ratings_nonspin;
  const courseRating = pcsData?.[courseType];

  if (!courseRating) return null;

  const rating = interpolateRating(courseRating, windSpeed);
  if (!rating) return null;

  return Math.round(rating * distance);
}

function calculateToT_GPH(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, usesSpinnaker: boolean): CorrectedTimeResult {
  const rating = usesSpinnaker ? boat.gph_spin_tot : boat.gph_nonspin_tot;

  if (!rating || rating === 0 || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(rating, 'ToT', 'Benchmark GPH ToT');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: rating.toFixed(4), validationWarning: validation.warning };
  }

  const corrected = Math.round(elapsedSeconds * rating);
  return { corrected, rating: rating.toFixed(4) };
}

function calculateToD_GPH(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, distance: number, usesSpinnaker: boolean, scratchRating: number | null = null): CorrectedTimeResult {
  const ratingValue = usesSpinnaker ? boat.gph_spin_tod : boat.gph_nonspin_tod;

  if (ratingValue === null || ratingValue === undefined || isNaN(ratingValue)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(ratingValue, 'ToD', 'Benchmark GPH ToD');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: ratingValue.toFixed(4), validationWarning: validation.warning };
  }

  const handicap = (scratchRating !== null && scratchRating !== undefined) ? ratingValue - scratchRating : ratingValue;
  const corrected = Math.round(elapsedSeconds - (handicap * distance));
  return { corrected, rating: ratingValue.toFixed(4) };
}

function calculateToT_IR(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, usesSpinnaker: boolean): CorrectedTimeResult {
  const rating = usesSpinnaker ? boat.ir_spin_tot : boat.ir_nonspin_tot;

  if (!rating || rating === 0 || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(rating, 'ToT', 'Benchmark IR# ToT');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: rating.toFixed(4), validationWarning: validation.warning };
  }

  return { corrected: Math.round(elapsedSeconds * rating), rating: rating.toFixed(4) };
}

function calculateToD_IR(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, distance: number, usesSpinnaker: boolean, scratchRating: number | null = null): CorrectedTimeResult {
  const ratingValue = usesSpinnaker ? boat.ir_spin_tod : boat.ir_nonspin_tod;

  if (ratingValue === null || ratingValue === undefined || isNaN(ratingValue)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(ratingValue, 'ToD', 'Benchmark IR# ToD');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: ratingValue.toFixed(4), validationWarning: validation.warning };
  }

  const handicap = (scratchRating !== null && scratchRating !== undefined) ? ratingValue - scratchRating : ratingValue;
  const corrected = Math.round(elapsedSeconds - (handicap * distance));
  return { corrected, rating: ratingValue.toFixed(4) };
}

function calculateStandard5WindsToT(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, usesSpinnaker: boolean): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.standard_5winds_spin : boat.standard_5winds_nonspin;
  const normalizedWind = normalizeWindCategory(windCategory);
  let rating = Number(data?.TOT?.[courseType]?.[normalizedWind]);

  if (!rating || rating === 0 || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  if (rating > 2) {
    rating = rating / 1000;
  }

  const validation = validateRatingForFormula(rating, 'ToT', 'Standard 5 Winds ToT');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: rating.toFixed(4), validationWarning: validation.warning };
  }

  return { corrected: Math.round(elapsedSeconds * rating), rating: rating.toFixed(4) };
}

function calculateStandard5WindsToD(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, distance: number, usesSpinnaker: boolean, scratchRating: number | null = null): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.standard_5winds_spin : boat.standard_5winds_nonspin;
  const normalizedWind = normalizeWindCategory(windCategory);
  let ratingValue = data?.TOD?.[courseType]?.[normalizedWind];

  if (ratingValue === null || ratingValue === undefined || (typeof ratingValue === 'number' && isNaN(ratingValue))) {
    return { corrected: elapsedSeconds, rating: null };
  }

  ratingValue = Number(ratingValue);
  const validation = validateRatingForFormula(ratingValue, 'ToD', 'Standard 5 Winds ToD');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: ratingValue.toFixed(4), validationWarning: validation.warning };
  }

  const handicap = (scratchRating !== null && scratchRating !== undefined) ? ratingValue - scratchRating : ratingValue;
  const corrected = Math.round(elapsedSeconds - (handicap * distance));
  return { corrected, rating: ratingValue.toFixed(4) };
}

function calculateSingleWindToT(elapsedSeconds: number, boat: Boat, courseType: string, usesSpinnaker: boolean): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.standard_single_wind_spin : boat.standard_single_wind_nonspin;
  const rating = Number(data?.TOT?.[courseType]);

  if (!rating || rating === 0 || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(rating, 'ToT', 'Standard 1 Wind ToT');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: rating.toFixed(4), validationWarning: validation.warning };
  }

  return { corrected: Math.round(elapsedSeconds * rating), rating: rating.toFixed(4) };
}

function calculateSingleWindToD(elapsedSeconds: number, boat: Boat, courseType: string, distance: number, usesSpinnaker: boolean, scratchRating: number | null = null): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.standard_single_wind_spin : boat.standard_single_wind_nonspin;
  let ratingValue = data?.TOD?.[courseType];

  if (ratingValue === null || ratingValue === undefined || (typeof ratingValue === 'number' && isNaN(ratingValue))) {
    return { corrected: elapsedSeconds, rating: null };
  }

  ratingValue = Number(ratingValue);
  const handicap = (scratchRating !== null && scratchRating !== undefined) ? ratingValue - scratchRating : ratingValue;
  const corrected = Math.round(elapsedSeconds - (handicap * distance));
  return { corrected, rating: ratingValue.toFixed(4) };
}

function calculateLegacy4WindToT(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, usesSpinnaker: boolean): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.legacy_4winds_spin : boat.legacy_4winds_nonspin;
  const is4WindFormat = ['V.Light', 'Light', 'Medium', 'Heavy'].includes(windCategory);
  const legacyWindCat = is4WindFormat ? windCategory : mapTo4WindCategory(windCategory);
  let rating = Number(data?.TOT?.[courseType]?.[legacyWindCat]);

  if (!rating || rating === 0 || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(rating, 'ToT', 'Legacy 4 Winds ToT');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: rating.toFixed(1), validationWarning: validation.warning };
  }

  let tcf: number;
  if (rating >= 10) {
    tcf = rating / 1000;
  } else {
    tcf = rating;
  }
  return { corrected: Math.round(elapsedSeconds * tcf), rating: tcf.toFixed(4) };
}

function calculateLegacy4WindToD(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, distance: number, usesSpinnaker: boolean, scratchRating: number | null = null): CorrectedTimeResult {
  const data = usesSpinnaker ? boat.legacy_4winds_spin : boat.legacy_4winds_nonspin;
  const is4WindFormat = ['V.Light', 'Light', 'Medium', 'Heavy'].includes(windCategory);
  const legacyWindCat = is4WindFormat ? windCategory : mapTo4WindCategory(windCategory);
  let ratingValue = data?.TOD?.[courseType]?.[legacyWindCat];

  if (ratingValue === null || ratingValue === undefined || (typeof ratingValue === 'number' && isNaN(ratingValue))) {
    return { corrected: elapsedSeconds, rating: null };
  }

  ratingValue = Number(ratingValue);

  if (ratingValue === 0 || isNaN(ratingValue)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  const validation = validateRatingForFormula(ratingValue, 'ToD', 'Legacy 4 Winds ToD');
  if (!validation.isValid) {
    return { corrected: elapsedSeconds, rating: ratingValue.toFixed(1), validationWarning: validation.warning };
  }

  const handicap = (scratchRating !== null && scratchRating !== undefined) ? ratingValue - scratchRating : ratingValue;
  const corrected = Math.round(elapsedSeconds - (handicap * distance));
  return { corrected, rating: ratingValue.toFixed(4) };
}

function calculatePHRFBenchmark(elapsedSeconds: number, boat: Boat, distance: number, usesSpinnaker: boolean): CorrectedTimeResult {
  const ratingRaw = usesSpinnaker ? boat.phrf_spin_bm : boat.phrf_nonspin_bm;
  const rating = Number(ratingRaw);
  if (ratingRaw === undefined || ratingRaw === null || isNaN(rating)) return { corrected: elapsedSeconds, rating: null };

  const allowanceSeconds = rating * distance;
  const corrected = Math.round(elapsedSeconds - allowanceSeconds);
  return { corrected, rating: rating.toString() };
}

function calculatePHRFSingleWind(elapsedSeconds: number, boat: Boat, courseType: string, distance: number, usesSpinnaker: boolean): CorrectedTimeResult {
  const phrfData = usesSpinnaker ? boat.phrf_single_wind_spin : boat.phrf_single_wind_nonspin;
  const rating = Number(phrfData?.[courseType]);

  if (phrfData?.[courseType] === undefined || phrfData?.[courseType] === null || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  return { corrected: Math.round(elapsedSeconds - (rating * distance)), rating: rating.toString() };
}

function calculatePHRF5Winds(elapsedSeconds: number, boat: Boat, courseType: string, windCategory: string, distance: number, usesSpinnaker: boolean): CorrectedTimeResult {
  const phrfData = usesSpinnaker ? boat.phrf_5winds_spin : boat.phrf_5winds_nonspin;
  const courseData = phrfData?.[courseType];
  const normalizedWind = normalizeWindCategory(windCategory);
  const rating = Number(courseData?.[normalizedWind]);

  if (courseData?.[normalizedWind] === undefined || courseData?.[normalizedWind] === null || isNaN(rating)) {
    return { corrected: elapsedSeconds, rating: null };
  }

  return { corrected: Math.round(elapsedSeconds - (rating * distance)), rating: rating.toString() };
}

function mapTo4WindCategory(fiveWindCat: string): string {
  const mapping: Record<string, string> = {
    'V.Light (<5)': 'V.Light',
    'Light (5-7)': 'Light',
    'Lt/Med (7-9)': 'Medium',
    'Medium (9-15)': 'Heavy',
    'Heavy (>15)': 'Heavy'
  };
  return mapping[fiveWindCat] || 'Medium';
}

export interface SeriesPoints {
  totalPoints: number;
  countedRaces: number;
  racePositions: number[];
}

export function calculateSeriesPoints(
  positions: number[],
  scoringMethod: string,
  numThrowouts: number
): SeriesPoints {
  if (scoringMethod === 'low_point') {
    const sorted = [...positions].sort((a, b) => b - a);
    const throwouts = sorted.slice(0, numThrowouts);
    const counted = positions.filter(p => !throwouts.includes(p) || throwouts.shift() !== p);

    return {
      totalPoints: counted.reduce((sum, pos) => sum + pos, 0),
      countedRaces: counted.length,
      racePositions: positions
    };
  }

  return {
    totalPoints: positions.reduce((sum, pos) => sum + pos, 0),
    countedRaces: positions.length,
    racePositions: positions
  };
}

export function applyRRSTiebreaker(
  boats: Array<{ boatId: string; totalPoints: number; racePositions: number[] }>,
  scoringMethod: string,
  numThrowouts: number
): Array<{ boatId: string; totalPoints: number; position: number }> {
  const tied = boats.slice().sort((a, b) => {
    if (a.totalPoints !== b.totalPoints) {
      return a.totalPoints - b.totalPoints;
    }

    const maxPosition = Math.max(...a.racePositions, ...b.racePositions, 10);

    for (let pos = 1; pos <= maxPosition; pos++) {
      const aCount = a.racePositions.filter(p => p === pos).length;
      const bCount = b.racePositions.filter(p => p === pos).length;

      if (aCount !== bCount) {
        return bCount - aCount;
      }
    }

    const maxRaces = Math.max(a.racePositions.length, b.racePositions.length);
    for (let i = maxRaces - 1; i >= 0; i--) {
      const aPos = a.racePositions[i] ?? 999;
      const bPos = b.racePositions[i] ?? 999;
      if (aPos !== bPos) {
        return aPos - bPos;
      }
    }

    return 0;
  });

  return tied.map((boat, index) => ({
    boatId: boat.boatId,
    totalPoints: boat.totalPoints,
    position: index + 1
  }));
}
