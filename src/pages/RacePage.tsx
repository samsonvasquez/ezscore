import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { scoreAllSystems, ScoringInput, calculateElapsedTimeForWind, calculateSeriesPoints, applyRRSTiebreaker, PCS_WIND_SPEEDS, lastScoringWarnings } from '../lib/scoringEngine';
import { formatOwnerName } from '../lib/formatters';
import { Clock, Plus, Trophy, Save, X, AlertCircle, Trash2, ArrowLeft, Edit2, RefreshCw, Upload } from 'lucide-react';
import MultiSelectBoatDropdown from '../components/MultiSelectBoatDropdown';
import CSVImportModal from '../components/CSVImportModal';
import type { Race, Boat, RaceEntry } from '../lib/types';
import { COURSE_TYPES, WIND_CATEGORIES_5, WIND_CATEGORIES_4, RATING_SYSTEMS } from '../lib/types';

interface RaceResult {
  rating_system: string;
  corrected_seconds: number;
  position: number;
}

interface RegattaBasic {
  id: string;
  legacy_format: string;
}

export default function RacePage() {
  const { raceId } = useParams();
  const navigate = useNavigate();
  const [race, setRace] = useState<Race | null>(null);
  const [regatta, setRegatta] = useState<RegattaBasic | null>(null);
  const [entries, setEntries] = useState<(RaceEntry & { boat: Boat; results?: RaceResult[] })[]>([]);
  const [availableBoats, setAvailableBoats] = useState<Boat[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddBoat, setShowAddBoat] = useState(false);
  const [selectedBoatIds, setSelectedBoatIds] = useState<string[]>([]);
  const [addingBoats, setAddingBoats] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [startTimeInput, setStartTimeInput] = useState('');
  const [finishTimes, setFinishTimes] = useState<Record<string, string>>({});
  const [finishSeconds, setFinishSeconds] = useState<Record<string, number>>({});
  const [modifiedEntries, setModifiedEntries] = useState<Set<string>>(new Set());
  const [savingEntry, setSavingEntry] = useState<string | null>(null);
  const [editingRace, setEditingRace] = useState(false);
  const [editValues, setEditValues] = useState({
    race_name: '',
    race_date: '',
    course_type: '',
    wind_category: '',
    wind_category_5winds: '',
    wind_category_4winds: '',
    course_distance: 0,
    uses_spinnaker: false,
    pcs_indexed_wind: null as number | null
  });
  const [recalculating, setRecalculating] = useState(false);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [showCSVImport, setShowCSVImport] = useState(false);

  useEffect(() => {
    if (raceId) {
      loadRaceData();
    }
  }, [raceId]);

  async function loadRaceData() {
    const { data: raceData } = await supabase
      .from('races')
      .select('*, scratch_boat:boats!races_scratch_boat_id_fkey(*)')
      .eq('id', raceId)
      .single();

    if (raceData) {
      setRace(raceData);
      const mapTo4Wind = (cat: string): string => {
        const mapping: Record<string, string> = {
          'V.Light (<5)': 'V.Light',
          'Light (5-7)': 'Light',
          'Lt/Med (7-9)': 'Medium',
          'Medium (9-15)': 'Medium',
          'Heavy (>15)': 'Heavy'
        };
        return mapping[cat] || 'Medium';
      };
      setEditValues({
        race_name: raceData.race_name,
        race_date: raceData.race_date,
        course_type: raceData.course_type,
        wind_category: raceData.wind_category,
        wind_category_5winds: raceData.wind_category,
        wind_category_4winds: raceData.wind_category_4winds || mapTo4Wind(raceData.wind_category),
        course_distance: raceData.course_distance,
        uses_spinnaker: raceData.uses_spinnaker,
        pcs_indexed_wind: raceData.pcs_indexed_wind
      });
      if (raceData.actual_start) {
        const startDate = new Date(raceData.actual_start);
        setStartTimeInput(formatTimeForInput(startDate));
      }

      if (raceData.regatta_id) {
        const { data: regattaData } = await supabase
          .from('regattas')
          .select('id, legacy_format')
          .eq('id', raceData.regatta_id)
          .single();
        if (regattaData) {
          setRegatta(regattaData);
        }
      }
    }

    const { data: entriesData } = await supabase
      .from('race_entries')
      .select('*, boat:boats(*)')
      .eq('race_id', raceId);

    if (entriesData) {
      const entryIds = entriesData.map(e => e.id);
      const { data: resultsData } = await supabase
        .from('race_results')
        .select('*')
        .in('race_entry_id', entryIds);

      const entriesWithResults = entriesData.map(entry => ({
        ...entry,
        results: resultsData?.filter(r => r.race_entry_id === entry.id) || []
      }));

      setEntries(entriesWithResults as any);

      const times: Record<string, string> = {};
      entriesData.forEach(entry => {
        if (entry.finish_time) {
          times[entry.id] = formatTimeForInput(new Date(entry.finish_time));
        }
      });
      setFinishTimes(times);
    }

    const { data: boatsData } = await supabase
      .from('boats')
      .select('*');

    if (boatsData) {
      setAvailableBoats(boatsData);
    }

    setLoading(false);
  }

  function formatTimeForInput(date: Date): string {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  }

  function formatElapsedTime(seconds: number): string {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function parseTimeToDate(timeStr: string, baseDate: string): Date {
    const [hours, minutes, seconds] = timeStr.split(':').map(Number);
    const date = new Date(baseDate + 'T00:00:00');
    date.setHours(hours, minutes, seconds || 0, 0);
    return date;
  }

  function calculateElapsedSeconds(startTime: string, finishTime: string, raceDate: string): number {
    const start = parseTimeToDate(startTime, raceDate);
    const finish = parseTimeToDate(finishTime, raceDate);
    let diff = Math.floor((finish.getTime() - start.getTime()) / 1000);
    if (diff < 0) {
      diff += 24 * 3600;
    }
    return diff;
  }

  async function handleSaveStartTime() {
    if (!startTimeInput || !race) return;

    const startDate = parseTimeToDate(startTimeInput, race.race_date);

    const { error } = await supabase
      .from('races')
      .update({ actual_start: startDate.toISOString(), status: 'in_progress' })
      .eq('id', raceId);

    if (!error) {
      await recalculateAllElapsedTimes(startDate);
      await loadRaceData();
    }
  }

  async function recalculateAllElapsedTimes(startDate: Date) {
    const startTimeStr = formatTimeForInput(startDate);

    for (const entry of entries) {
      if (!entry.finish_time) continue;

      const finishDate = new Date(entry.finish_time);
      const finishTimeStr = formatTimeForInput(finishDate);
      const elapsed = calculateElapsedSeconds(startTimeStr, finishTimeStr, race!.race_date);

      await supabase
        .from('race_entries')
        .update({ elapsed_seconds: elapsed })
        .eq('id', entry.id);
    }
  }

  async function handleAddBoat() {
    if (selectedBoatIds.length === 0) return;

    setAddingBoats(true);

    const entriesToInsert = selectedBoatIds.map(boatId => ({
      race_id: raceId!,
      boat_id: boatId,
      status: 'entered'
    }));

    const { error } = await supabase
      .from('race_entries')
      .insert(entriesToInsert);

    if (!error) {
      setShowAddBoat(false);
      setSelectedBoatIds([]);
      await loadRaceData();
    }

    setAddingBoats(false);
  }

  async function handleSaveAllFinishTimes() {
    if (!race?.actual_start || modifiedEntries.size === 0) return;

    setSavingEntry('all');

    const startTimeStr = formatTimeForInput(new Date(race.actual_start));

    for (const entryId of modifiedEntries) {
      const finishTime = finishTimes[entryId];
      if (!finishTime) continue;

      const seconds = finishSeconds[entryId] ?? 0;
      const finishTimeWithSeconds = `${finishTime}:${seconds.toString().padStart(2, '0')}`;
      const elapsed = calculateElapsedSeconds(startTimeStr, finishTimeWithSeconds, race.race_date);
      const finishDate = parseTimeToDate(finishTimeWithSeconds, race.race_date);

      await supabase
        .from('race_entries')
        .update({
          finish_time: finishDate.toISOString(),
          elapsed_seconds: elapsed,
          status: 'finished'
        })
        .eq('id', entryId);
    }

    if (!race.scratch_boat_id && entries.length > 0) {
      const fastestBoat = entries.reduce((fastest, current) => {
        if (!fastest) return current;
        const currentRating = race.uses_spinnaker
          ? current.boat.pcs_ratings_spin?.[race.course_type]
          : current.boat.pcs_ratings_nonspin?.[race.course_type];
        const fastestRating = race.uses_spinnaker
          ? fastest.boat.pcs_ratings_spin?.[race.course_type]
          : fastest.boat.pcs_ratings_nonspin?.[race.course_type];

        if (!currentRating || !fastestRating) return fastest;
        return currentRating < fastestRating ? current : fastest;
      });

      if (fastestBoat?.boat.id) {
        await supabase
          .from('races')
          .update({ scratch_boat_id: fastestBoat.boat.id })
          .eq('id', raceId);
      }
    }

    setSavingEntry(null);
    setModifiedEntries(new Set());
    await loadRaceData();
  }

  async function handleClearFinish(entryId: string) {
    await supabase
      .from('race_entries')
      .update({
        finish_time: null,
        elapsed_seconds: null,
        status: 'entered'
      })
      .eq('id', entryId);

    setFinishTimes(prev => {
      const next = { ...prev };
      delete next[entryId];
      return next;
    });

    setModifiedEntries(prev => {
      const next = new Set(prev);
      next.delete(entryId);
      return next;
    });

    await supabase
      .from('race_results')
      .delete()
      .eq('race_entry_id', entryId);

    loadRaceData();
  }

  async function handleScoreRace() {
    if (!race) return;

    setScoring(true);
    setValidationWarnings([]);

    try {
      const { data: freshRaceData, error: raceError } = await supabase
        .from('races')
        .select('*, scratch_boat:boats!races_scratch_boat_id_fkey(*)')
        .eq('id', raceId)
        .single();

      if (raceError || !freshRaceData) {
        alert('Failed to fetch race data');
        setScoring(false);
        return;
      }

      if (!freshRaceData.course_distance || freshRaceData.course_distance <= 0) {
        alert('Invalid race distance. Please set a valid distance (greater than 0) before scoring.');
        setScoring(false);
        return;
      }

      const currentRace = freshRaceData;

      let scoringInputs: ScoringInput[] = entries
        .filter(e => e.status === 'finished' && e.elapsed_seconds)
        .map(entry => ({
          boat: entry.boat,
          race: currentRace,
          entry,
          isGhost: false,
          legacyFormat: regatta?.legacy_format || '4winds'
        }));

    const hasFarr40 = scoringInputs.some(input => input.boat.class === 'Farr 40');

    if (!hasFarr40 && scoringInputs.length > 0) {
      const { data: farr40Boats } = await supabase
        .from('boats')
        .select('*')
        .eq('class', 'Farr 40')
        .limit(1);

      if (farr40Boats && farr40Boats.length > 0) {
        const farr40 = farr40Boats[0];

        const pcsData = currentRace.uses_spinnaker
          ? farr40.pcs_ratings_spin
          : farr40.pcs_ratings_nonspin;

        if (pcsData && pcsData[currentRace.course_type]) {
          const nonGhostInputs = scoringInputs.filter(i => !i.isGhost);
          let highestIWS = 0;

          for (const input of nonGhostInputs) {
            const boatPcsData = currentRace.uses_spinnaker
              ? input.boat.pcs_ratings_spin
              : input.boat.pcs_ratings_nonspin;
            const courseRating = boatPcsData?.[currentRace.course_type];

            if (courseRating && input.entry.elapsed_seconds && currentRace.course_distance > 0) {
              const actualSecPerNM = input.entry.elapsed_seconds / currentRace.course_distance;
              const impliedWind = calculateImpliedWindForBoat(actualSecPerNM, courseRating);
              if (impliedWind > highestIWS) {
                highestIWS = impliedWind;
              }
            }
          }

          if (highestIWS > 0 && currentRace.course_distance > 0) {
            const ghostElapsed = calculateElapsedTimeForWind(
              farr40,
              currentRace.course_type,
              highestIWS,
              currentRace.course_distance,
              currentRace.uses_spinnaker
            );

            if (ghostElapsed && ghostElapsed > 0) {
              const ghostEntry: RaceEntry = {
                id: 'ghost-farr40',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                race_id: currentRace.id,
                boat_id: farr40.id,
                finish_time: null,
                elapsed_seconds: ghostElapsed,
                status: 'finished'
              };

              scoringInputs.push({
                boat: farr40,
                race: currentRace,
                entry: ghostEntry,
                isGhost: true,
                ghostImpliedWind: highestIWS
              });
            }
          }
        }
      }
    }

    const allResults = scoreAllSystems(scoringInputs);

    if (lastScoringWarnings.length > 0) {
      setValidationWarnings(lastScoringWarnings);
    }

    for (const [system, results] of allResults.entries()) {
      for (const result of results) {
        await supabase
          .from('race_results')
          .upsert({
            race_entry_id: result.entry_id,
            rating_system: system,
            corrected_seconds: result.corrected_seconds,
            position: result.position || 0,
            points: result.position || 0,
            rating_used: result.rating_used
          }, {
            onConflict: 'race_entry_id,rating_system'
          });
      }
    }

    await supabase
      .from('races')
      .update({ status: 'completed' })
      .eq('id', raceId);

    if (currentRace.regatta_id) {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

        await fetch(`${supabaseUrl}/functions/v1/calculate-series-results`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${anonKey}`
          },
          body: JSON.stringify({ regattaId: currentRace.regatta_id })
        });
      } catch (error) {
        console.error('Error triggering series calculation:', error);
      }
    }

    loadRaceData();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setValidationWarnings([`Scoring error: ${errorMessage}`]);
      console.error('Scoring error:', error);
    } finally {
      setScoring(false);
    }
  }

  async function calculateAndUpdateSeriesResults(regattaId: string) {
    try {
      const { data: regattaData } = await supabase
        .from('regattas')
        .select('*')
        .eq('id', regattaId)
        .single();

      if (!regattaData) return;

      const { data: allRaces } = await supabase
        .from('races')
        .select('id, race_date')
        .eq('regatta_id', regattaId)
        .eq('status', 'completed')
        .order('race_date', { ascending: true });

      if (!allRaces || allRaces.length === 0) return;

      const raceIds = allRaces.map(r => r.id);

      const { data: allEntries } = await supabase
        .from('race_entries')
        .select('id, boat_id, race_id')
        .in('race_id', raceIds)
        .eq('status', 'finished');

      if (!allEntries || allEntries.length === 0) return;

      const boatIds = Array.from(new Set(allEntries.map(e => e.boat_id)));

      const { data: allResults } = await supabase
        .from('race_results')
        .select('race_entry_id, rating_system, position')
        .in('race_entry_id', allEntries.map(e => e.id));

      if (!allResults) return;

      for (const system of RATING_SYSTEMS) {
        const systemResults = allResults.filter(r => r.rating_system === system);

        const boatSeriesData: Array<{
          boatId: string;
          totalPoints: number;
          racePositions: number[];
        }> = [];

        for (const boatId of boatIds) {
          const boatResults = systemResults.filter(r =>
            allEntries.find(e => e.id === r.race_entry_id && e.boat_id === boatId)
          );

          if (boatResults.length === 0) continue;

          const positionsByRace = raceIds.map(raceId => {
            const entry = allEntries.find(e => e.boat_id === boatId && e.race_id === raceId);
            if (!entry) return null;
            const result = boatResults.find(r => r.race_entry_id === entry.id);
            return result?.position ?? null;
          }).filter((p): p is number => p !== null);

          const positions = positionsByRace;

          const seriesPoints = calculateSeriesPoints(
            positions,
            regattaData.scoring_method || 'low_point',
            regattaData.num_throwouts || 0
          );

          boatSeriesData.push({
            boatId,
            totalPoints: seriesPoints.totalPoints,
            racePositions: seriesPoints.racePositions
          });
        }

        if (boatSeriesData.length === 0) continue;

        const rankedBoats = applyRRSTiebreaker(
          boatSeriesData,
          regattaData.scoring_method || 'low_point',
          regattaData.num_throwouts || 0
        );

        for (const boat of rankedBoats) {
          const boatData = boatSeriesData.find(b => b.boatId === boat.boatId);
          if (!boatData) continue;

          const seriesCalc = calculateSeriesPoints(
            boatData.racePositions,
            regattaData.scoring_method || 'low_point',
            regattaData.num_throwouts || 0
          );

          await supabase
            .from('series_results')
            .upsert({
              regatta_id: regattaId,
              boat_id: boat.boatId,
              rating_system: system,
              total_points: boat.totalPoints,
              races_sailed: boatData.racePositions.length,
              races_counted: seriesCalc.countedRaces,
              series_position: boat.position
            }, {
              onConflict: 'regatta_id,boat_id,rating_system'
            });
        }
      }
    } catch (error) {
      console.error('Error calculating series results:', error);
    }
  }

  async function handleSaveRaceSettings() {
    if (!race) return;

    setRecalculating(true);

    const entryIds = entries.map(e => e.id);
    if (entryIds.length > 0) {
      await supabase.from('race_results').delete().in('race_entry_id', entryIds);
    }

    await supabase
      .from('races')
      .update({
        race_name: editValues.race_name,
        race_date: editValues.race_date,
        course_type: editValues.course_type,
        wind_category: editValues.wind_category,
        wind_category_4winds: editValues.wind_category_4winds || null,
        course_distance: editValues.course_distance,
        uses_spinnaker: editValues.uses_spinnaker,
        pcs_indexed_wind: editValues.pcs_indexed_wind,
        status: 'in_progress'
      })
      .eq('id', raceId);

    setEditingRace(false);
    await loadRaceData();
    setRecalculating(false);
  }

  function handleCancelEdit() {
    if (race) {
      const mapTo4Wind = (cat: string): string => {
        const mapping: Record<string, string> = {
          'V.Light (<5)': 'V.Light',
          'Light (5-7)': 'Light',
          'Lt/Med (7-9)': 'Medium',
          'Medium (9-15)': 'Medium',
          'Heavy (>15)': 'Heavy'
        };
        return mapping[cat] || 'Medium';
      };
      setEditValues({
        race_name: race.race_name,
        race_date: race.race_date,
        course_type: race.course_type,
        wind_category: race.wind_category,
        wind_category_5winds: race.wind_category,
        wind_category_4winds: race.wind_category_4winds || mapTo4Wind(race.wind_category),
        course_distance: race.course_distance,
        uses_spinnaker: race.uses_spinnaker,
        pcs_indexed_wind: race.pcs_indexed_wind
      });
    }
    setEditingRace(false);
  }

  function calculateImpliedWindForBoat(actualSecPerNM: number, courseRating: Record<string, number>): number {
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

  async function handleDeleteRace() {
    if (!race) return;

    if (!confirm(`Are you sure you want to delete "${race.race_name}"? This will also delete all entries and results for this race.`)) {
      return;
    }

    const entryIds = entries.map(e => e.id);
    if (entryIds.length > 0) {
      await supabase.from('race_results').delete().in('race_entry_id', entryIds);
    }
    await supabase.from('race_entries').delete().eq('race_id', raceId);
    await supabase.from('races').delete().eq('id', raceId);

    navigate('/regattas');
  }

  if (loading) {
    return <div className="text-center py-8">Loading race...</div>;
  }

  if (!race) {
    return <div className="text-center py-8">Race not found</div>;
  }

  const enteredBoats = entries.map(e => e.boat_id);
  const boatsNotEntered = availableBoats.filter(b => !enteredBoats.includes(b.id));
  const hasStartTime = !!race.actual_start;
  const finishedCount = entries.filter(e => e.status === 'finished').length;

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/regattas')}
        className="flex items-center space-x-2 px-4 py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Regattas</span>
      </button>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">{race.race_name}</h1>
            <p className="text-slate-600">
              {race.course_type} - {race.course_distance}nm - {race.wind_category} - {race.uses_spinnaker ? 'Spinnaker' : 'Non-Spinnaker'}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              race.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
              race.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
              'bg-green-100 text-green-700'
            }`}>
              {race.status}
            </span>
            <button
              onClick={handleDeleteRace}
              className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition"
              title="Delete race"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {validationWarnings.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-red-800 mb-2">Data Integrity Warning</h3>
                <div className="space-y-1">
                  {validationWarnings.map((warning, idx) => (
                    <p key={idx} className="text-sm text-red-700 whitespace-pre-wrap">{warning}</p>
                  ))}
                </div>
                <p className="text-xs text-red-600 mt-3">Please verify the start time and elapsed times are correct. If this warning persists, you may need to re-enter the race data.</p>
              </div>
              <button
                onClick={() => setValidationWarnings([])}
                className="text-red-400 hover:text-red-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="bg-slate-50 rounded-lg p-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            <Clock className="w-4 h-4 inline mr-2" />
            Class Start Time
          </label>
          <div className="flex items-center space-x-3">
            <input
              type="time"
              step="1"
              value={startTimeInput}
              onChange={(e) => setStartTimeInput(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg font-mono text-lg"
            />
            <button
              onClick={handleSaveStartTime}
              disabled={!startTimeInput}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              <span>Set Start Time</span>
            </button>
            {hasStartTime && (
              <span className="text-green-600 font-medium">
                Started at {new Date(race.actual_start!).toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 mt-4">
          <button
            onClick={() => setEditingRace(!editingRace)}
            disabled={scoring}
            className="flex items-center space-x-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition"
          >
            <Edit2 className="w-4 h-4" />
            <span>{editingRace ? 'Cancel' : 'Edit Race Settings'}</span>
          </button>
        </div>

        {editingRace && (
          <div className="bg-slate-50 rounded-lg p-4 mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Race Name
                </label>
                <input
                  type="text"
                  value={editValues.race_name}
                  onChange={(e) => setEditValues(prev => ({ ...prev, race_name: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  placeholder="Enter race name..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Race Date
                </label>
                <input
                  type="date"
                  value={editValues.race_date}
                  onChange={(e) => setEditValues(prev => ({ ...prev, race_date: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Course Type
                </label>
                <select
                  value={editValues.course_type}
                  onChange={(e) => setEditValues(prev => ({ ...prev, course_type: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="">Select course type...</option>
                  {COURSE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Wind Category - 5 Wind Ratings
                </label>
                <select
                  value={editValues.wind_category_5winds}
                  onChange={(e) => {
                    const value = e.target.value;
                    const mapping: Record<string, string> = {
                      'V.Light (<5)': 'V.Light',
                      'Light (5-7)': 'Light',
                      'Lt/Med (7-9)': 'Medium',
                      'Medium (9-15)': 'Medium',
                      'Heavy (>15)': 'Heavy'
                    };
                    setEditValues(prev => ({
                      ...prev,
                      wind_category_5winds: value,
                      wind_category: value,
                      wind_category_4winds: mapping[value] || 'Medium'
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="">Select wind category...</option>
                  {WIND_CATEGORIES_5.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Wind Category - 4 Wind Ratings
                </label>
                <select
                  value={editValues.wind_category_4winds}
                  onChange={(e) => setEditValues(prev => ({ ...prev, wind_category_4winds: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="">Select wind category...</option>
                  {WIND_CATEGORIES_4.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Course Distance (nm)
                </label>
                <input
                  type="number"
                  value={editValues.course_distance}
                  onChange={(e) => setEditValues(prev => ({ ...prev, course_distance: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  step="0.1"
                  min="0"
                />
              </div>

              <div className="flex items-center space-x-3 md:col-span-2">
                <input
                  type="checkbox"
                  id="spinnaker"
                  checked={editValues.uses_spinnaker}
                  onChange={(e) => setEditValues(prev => ({ ...prev, uses_spinnaker: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300"
                />
                <label htmlFor="spinnaker" className="text-sm font-medium text-slate-700">
                  Spinnaker Allowed
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-3 pt-2 border-t border-slate-200">
              <button
                onClick={handleSaveRaceSettings}
                disabled={recalculating}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
              >
                <Save className="w-4 h-4" />
                <span>{recalculating ? 'Saving...' : 'Save Changes'}</span>
              </button>
              <button
                onClick={handleCancelEdit}
                disabled={recalculating}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 disabled:opacity-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">
              Entries ({entries.length}) - {finishedCount} Finished
            </h2>
            {modifiedEntries.size > 0 && (
              <p className="text-sm text-amber-600 mt-1">
                {modifiedEntries.size} unsaved change{modifiedEntries.size !== 1 ? 's' : ''}
              </p>
            )}
          </div>
          <div className="flex items-center space-x-3">
            {modifiedEntries.size > 0 && (
              <button
                onClick={handleSaveAllFinishTimes}
                disabled={savingEntry === 'all'}
                className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
              >
                <Save className="w-4 h-4" />
                <span>{savingEntry === 'all' ? 'Saving...' : 'Save All'}</span>
              </button>
            )}
            <button
              onClick={() => setShowCSVImport(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition"
            >
              <Upload className="w-4 h-4" />
              <span>Import CSV</span>
            </button>
            <button
              onClick={() => setShowAddBoat(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Boat</span>
            </button>
          </div>
        </div>

        {showAddBoat && (
          <div className="bg-slate-50 p-4 rounded-lg mb-4 space-y-3">
            <label className="block text-sm font-medium text-slate-700">Select Boats</label>
            <MultiSelectBoatDropdown
              boats={boatsNotEntered}
              selectedBoatIds={selectedBoatIds}
              onSelectionChange={setSelectedBoatIds}
            />
            <div className="flex items-center space-x-3 pt-2">
              <button
                onClick={handleAddBoat}
                disabled={selectedBoatIds.length === 0 || addingBoats}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {addingBoats && <span>Adding...</span>}
                {!addingBoats && <span>{selectedBoatIds.length > 0 ? `Add ${selectedBoatIds.length} Boat${selectedBoatIds.length !== 1 ? 's' : ''}` : 'Add'}</span>}
              </button>
              <button
                onClick={() => {
                  setShowAddBoat(false);
                  setSelectedBoatIds([]);
                }}
                disabled={addingBoats}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 disabled:opacity-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {!hasStartTime && entries.length > 0 && (
          <div className="flex items-center space-x-2 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            <span className="text-amber-800">Set a start time before entering finish times</span>
          </div>
        )}

        {entries.length === 0 ? (
          <p className="text-center text-slate-500 py-8">No boats entered yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Boat</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Sail #</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Owner</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Finish Time</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Elapsed</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-800">{entry.boat.class}</td>
                    <td className="py-3 px-4 text-slate-600">{entry.boat.sail_number}</td>
                    <td className="py-3 px-4 text-slate-600">{formatOwnerName(entry.boat.owner_name)}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        <input
                          type="time"
                          step="1"
                          value={finishTimes[entry.id] || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            const now = new Date();
                            setFinishTimes(prev => ({ ...prev, [entry.id]: value }));
                            setFinishSeconds(prev => ({ ...prev, [entry.id]: now.getSeconds() }));
                            if (value) {
                              setModifiedEntries(prev => new Set(prev).add(entry.id));
                            }
                          }}
                          disabled={!hasStartTime}
                          className={`px-2 py-1 border rounded font-mono disabled:bg-slate-100 disabled:text-slate-400 ${
                            modifiedEntries.has(entry.id) ? 'border-amber-400 bg-amber-50' : 'border-slate-300'
                          }`}
                        />
                        {modifiedEntries.has(entry.id) && (
                          <span className="text-xs text-amber-600 font-medium">Unsaved</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {entry.elapsed_seconds ? formatElapsedTime(entry.elapsed_seconds) : '-'}
                    </td>
                    <td className="py-3 px-4">
                      {entry.status === 'finished' && (
                        <button
                          onClick={() => handleClearFinish(entry.id)}
                          className="flex items-center space-x-1 px-3 py-1 bg-red-100 text-red-700 text-sm rounded hover:bg-red-200"
                        >
                          <X className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {finishedCount > 0 && race.status !== 'completed' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-800">Score Race</h2>
              <p className="text-slate-600 text-sm">Calculate corrected times for all rating systems</p>
            </div>
            <button
              onClick={handleScoreRace}
              disabled={scoring}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <Trophy className="w-5 h-5" />
              <span>{scoring ? 'Scoring...' : 'Score Race'}</span>
            </button>
          </div>
        </div>
      )}

      {finishedCount > 0 && race.status === 'completed' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-800">Recalculate Results</h2>
              <p className="text-slate-600 text-sm">Rescore the race with current settings</p>
            </div>
            <button
              onClick={handleScoreRace}
              disabled={scoring}
              className="flex items-center space-x-2 px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              <RefreshCw className="w-5 h-5" />
              <span>{scoring ? 'Recalculating...' : 'Recalculate'}</span>
            </button>
          </div>
        </div>
      )}

      {race.status === 'completed' && (
        <div className="bg-green-50 border-2 border-green-200 rounded-lg p-6 text-center">
          <Trophy className="w-12 h-12 text-green-600 mx-auto mb-3" />
          <p className="text-green-800 font-medium mb-4">Race scored!</p>
          <Link
            to={`/results?race=${raceId}`}
            className="inline-block px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
          >
            View Results
          </Link>
        </div>
      )}

      {showCSVImport && (
        <CSVImportModal
          raceId={raceId!}
          onClose={() => setShowCSVImport(false)}
          onImportComplete={() => {
            setShowCSVImport(false);
            loadRaceData();
          }}
        />
      )}
    </div>
  );
}
