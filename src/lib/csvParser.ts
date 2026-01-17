export interface ParsedEntry {
  sailNumber: string;
  boatName: string;
  skipper: string;
  position: number;
  finishTime: string;
  elapsedTime: string;
  correctedElapsedTime?: string;
  points?: number;
}

export interface ParsedClass {
  className: string;
  startTime: string;
  entries: ParsedEntry[];
}

export interface ParsedCSVRace {
  raceNumber: number;
  raceDate: string;
  classes: ParsedClass[];
}

export function parseCSVRaceResults(csvContent: string): ParsedCSVRace {
  const lines = csvContent.split('\n').map(line => line.trim()).filter(line => line);

  if (lines.length === 0) {
    throw new Error('CSV file is empty');
  }

  const raceNumber = extractRaceNumber(lines[0]);
  let raceDate = '';
  const classes: ParsedClass[] = [];

  let headerLine = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes('class') && lines[i].toLowerCase().includes('start time')) {
      headerLine = i;
      break;
    }
  }

  if (headerLine === -1) {
    throw new Error('Could not find header row in CSV');
  }

  let currentClass: ParsedClass | null = null;

  for (let i = headerLine + 1; i < lines.length; i++) {
    const line = lines[i];
    const values = parseCSVLine(line);

    if (values.length < 10) continue;

    const classValue = values[0].trim();
    const startTimeValue = values[1].trim();

    // Only create a new class if the class name or start time has changed
    if (classValue && startTimeValue) {
      const extractedTime = extractTime(startTimeValue);
      const isNewClass = !currentClass ||
                         currentClass.className !== classValue ||
                         currentClass.startTime !== extractedTime;

      if (isNewClass) {
        if (currentClass) {
          classes.push(currentClass);
        }

        currentClass = {
          className: classValue,
          startTime: extractedTime,
          entries: []
        };

        if (!raceDate) {
          raceDate = extractDate(startTimeValue);
        }
      }
    }

    if (currentClass && values[3]) {
      const entry: ParsedEntry = {
        sailNumber: values[3].trim(),
        boatName: cleanBoatName(values[4].trim()),
        skipper: values[5].trim(),
        position: parseInt(values[2].trim()) || 0,
        finishTime: extractTime(values[9].trim()),
        elapsedTime: values[10].trim(),
        correctedElapsedTime: values[11].trim(),
        points: values[13] ? parseFloat(values[13].trim()) : undefined
      };

      if (entry.sailNumber) {
        currentClass.entries.push(entry);
      }
    }
  }

  if (currentClass) {
    classes.push(currentClass);
  }

  if (classes.length === 0) {
    throw new Error('No race classes found in CSV');
  }

  return {
    raceNumber,
    raceDate,
    classes
  };
}

function extractRaceNumber(firstLine: string): number {
  const match = firstLine.match(/Race:\s*(\d+)/i);
  return match ? parseInt(match[1]) : 1;
}

function extractDate(dateTimeStr: string): string {
  const match = dateTimeStr.match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : new Date().toISOString().split('T')[0];
}

function extractTime(timeStr: string): string {
  const match = timeStr.match(/(\d{1,2}:\d{2}:\d{2})/);
  return match ? match[1] : timeStr;
}

function cleanBoatName(nameWithClass: string): string {
  const match = nameWithClass.match(/^(.+?)\s*\([^)]+\)$/);
  return match ? match[1].trim() : nameWithClass;
}

function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  values.push(current);
  return values;
}

export function parseElapsedTimeToSeconds(elapsedStr: string): number {
  const parts = elapsedStr.split(':').map(p => parseFloat(p));

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }

  return 0;
}
