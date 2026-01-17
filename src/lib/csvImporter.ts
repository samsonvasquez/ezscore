import { supabase } from './supabase';
import type { Boat, RaceEntry } from './types';
import type { ParsedClass, ParsedEntry } from './csvParser';
import { parseElapsedTimeToSeconds } from './csvParser';

export interface BoatMatch {
  entry: ParsedEntry;
  boat: Boat | null;
  status: 'matched' | 'not_found' | 'ambiguous';
}

export interface ImportResult {
  success: boolean;
  totalEntries: number;
  importedCount: number;
  skippedCount: number;
  errors: string[];
  warnings: string[];
}

export async function matchBoatsFromCSV(
  entries: ParsedEntry[]
): Promise<BoatMatch[]> {
  const sailNumbers = entries.map(e => e.sailNumber);

  const { data: boats } = await supabase
    .from('boats')
    .select('*')
    .in('sail_number', sailNumbers);

  const boatsBySailNumber = new Map<string, Boat[]>();
  boats?.forEach(boat => {
    if (!boatsBySailNumber.has(boat.sail_number)) {
      boatsBySailNumber.set(boat.sail_number, []);
    }
    boatsBySailNumber.get(boat.sail_number)!.push(boat);
  });

  return entries.map(entry => {
    const matchingBoats = boatsBySailNumber.get(entry.sailNumber) || [];

    if (matchingBoats.length === 0) {
      return { entry, boat: null, status: 'not_found' as const };
    } else if (matchingBoats.length === 1) {
      return { entry, boat: matchingBoats[0], status: 'matched' as const };
    } else {
      return { entry, boat: matchingBoats[0], status: 'ambiguous' as const };
    }
  });
}

export async function importRaceEntries(
  raceId: string,
  raceDate: string,
  classData: ParsedClass,
  matches: BoatMatch[],
  skipUnmatched: boolean = true
): Promise<ImportResult> {
  const result: ImportResult = {
    success: false,
    totalEntries: matches.length,
    importedCount: 0,
    skippedCount: 0,
    errors: [],
    warnings: []
  };

  const { data: race } = await supabase
    .from('races')
    .select('*')
    .eq('id', raceId)
    .single();

  if (!race) {
    result.errors.push('Race not found');
    return result;
  }

  const startDateTime = parseTimeToDate(classData.startTime, raceDate);

  await supabase
    .from('races')
    .update({
      actual_start: startDateTime.toISOString(),
      status: 'in_progress'
    })
    .eq('id', raceId);

  for (const match of matches) {
    if (!match.boat) {
      if (skipUnmatched) {
        result.skippedCount++;
        result.warnings.push(`Skipped ${match.entry.sailNumber} - boat not found`);
        continue;
      } else {
        result.errors.push(`Boat ${match.entry.sailNumber} not found in database`);
        continue;
      }
    }

    try {
      const finishDateTime = parseTimeToDate(match.entry.finishTime, raceDate);
      const elapsedSeconds = parseElapsedTimeToSeconds(match.entry.elapsedTime);

      const { data: existingEntry } = await supabase
        .from('race_entries')
        .select('id')
        .eq('race_id', raceId)
        .eq('boat_id', match.boat.id)
        .maybeSingle();

      if (existingEntry) {
        await supabase
          .from('race_entries')
          .update({
            finish_time: finishDateTime.toISOString(),
            elapsed_seconds: elapsedSeconds,
            status: 'finished'
          })
          .eq('id', existingEntry.id);
      } else {
        await supabase
          .from('race_entries')
          .insert({
            race_id: raceId,
            boat_id: match.boat.id,
            finish_time: finishDateTime.toISOString(),
            elapsed_seconds: elapsedSeconds,
            status: 'finished'
          });
      }

      result.importedCount++;
    } catch (error) {
      result.errors.push(`Failed to import ${match.entry.sailNumber}: ${error}`);
    }
  }

  result.success = result.importedCount > 0;
  return result;
}

function parseTimeToDate(timeStr: string, baseDate: string): Date {
  const [hours, minutes, seconds] = timeStr.split(':').map(Number);
  const date = new Date(baseDate + 'T00:00:00');
  date.setHours(hours, minutes, seconds || 0, 0);
  return date;
}
