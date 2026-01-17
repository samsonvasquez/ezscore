import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { formatOwnerName } from '../lib/formatters';
import { Download, Clock, Navigation, Wind, Printer, Ruler, ArrowLeft, RefreshCw, Edit2, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Race, RaceEntry, RaceResult, Boat } from '../lib/types';
import { RATING_SYSTEMS } from '../lib/types';

interface ResultRow {
  boat: Boat;
  entry: RaceEntry;
  results: Map<string, RaceResult>;
}

interface SystemFieldRequirements {
  showDistance: boolean;
  showCourseType: boolean;
  showWind: boolean;
}

function getSystemDisplayName(system: string): string {
  const systemIndex = Array.from(RATING_SYSTEMS).indexOf(system);
  if (systemIndex === -1) return system;
  return `${systemIndex + 1}. ${system}`;
}

function getSystemFieldRequirements(system: string): SystemFieldRequirements {
  const lowerSystem = system.toLowerCase();

  const isToT = lowerSystem.includes('tot');
  const isToD = lowerSystem.includes('tod') || lowerSystem.includes('phrf');
  const isPCS = lowerSystem.includes('pcs');
  const is1Wind = lowerSystem.includes('1 wind');
  const isBenchmark = lowerSystem.includes('benchmark');

  return {
    showDistance: isToD || isPCS,
    showCourseType: !isBenchmark,
    showWind: !is1Wind && !isPCS && !isBenchmark
  };
}

function getSystemFormula(system: string): string {
  if (system === 'PCS Indexed Wind') {
    return 'Ranking = Highest IWS | CT = Boat_Elapsed × (Indexed_Wind / Boat_IWS)';
  }
  if (system.includes('ToT')) {
    return 'CT = Elapsed × TCF';
  }
  if (system.includes('PHRF')) {
    return 'CT = Elapsed - (Rating × Distance)';
  }
  if (system.includes('ToD')) {
    return 'CT = Elapsed - ((Rating - Scratch) × Distance)';
  }
  return '';
}

interface SeriesResultRow {
  boat: Boat;
  totalPoints: number;
  racesSailed: number;
  racesCounted: number;
  position: number;
}

interface PointAdjustment {
  id: string;
  regatta_id: string;
  boat_id: string;
  race_id: string;
  rating_system: string;
  adjustment_type: 'multiplier' | 'override';
  adjustment_value: number;
  original_points: number;
  adjusted_points: number;
  reason: string;
  adjusted_by: string;
}

interface EditPointsModalProps {
  isOpen: boolean;
  onClose: () => void;
  boatName: string;
  raceName: string;
  originalPoints: number;
  currentAdjustment: PointAdjustment | null;
  onSave: (adjustmentType: 'multiplier' | 'override', value: number, reason: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

interface EditRaceMultiplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  raceName: string;
  currentMultiplier: number;
  onSave: (multiplier: number) => Promise<void>;
}

function EditPointsModal({ isOpen, onClose, boatName, raceName, originalPoints, currentAdjustment, onSave, onDelete }: EditPointsModalProps) {
  const [adjustmentType, setAdjustmentType] = useState<'multiplier' | 'override'>(currentAdjustment?.adjustment_type || 'multiplier');
  const [value, setValue] = useState<string>(currentAdjustment?.adjustment_value.toString() || '1.0');
  const [reason, setReason] = useState<string>(currentAdjustment?.reason || '');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const calculatedPoints = adjustmentType === 'multiplier'
    ? originalPoints * parseFloat(value || '1')
    : parseFloat(value || originalPoints.toString());

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(adjustmentType, parseFloat(value), reason);
      onClose();
    } catch (error) {
      console.error('Error saving adjustment:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await onDelete();
      onClose();
    } catch (error) {
      console.error('Error deleting adjustment:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">Adjust Points</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <p className="text-sm text-slate-600">Boat: <span className="font-semibold text-slate-800">{boatName}</span></p>
            <p className="text-sm text-slate-600">Race: <span className="font-semibold text-slate-800">{raceName}</span></p>
            <p className="text-sm text-slate-600 mt-2">Original Points: <span className="font-semibold text-slate-800">{originalPoints}</span></p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Adjustment Type</label>
            <div className="flex space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  checked={adjustmentType === 'multiplier'}
                  onChange={() => setAdjustmentType('multiplier')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm text-slate-700">Multiplier (e.g., 0.5 for redress)</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  checked={adjustmentType === 'override'}
                  onChange={() => setAdjustmentType('override')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm text-slate-700">Set Points</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {adjustmentType === 'multiplier' ? 'Multiplier' : 'New Points'}
            </label>
            <input
              type="number"
              step="0.1"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder={adjustmentType === 'multiplier' ? '1.0' : originalPoints.toString()}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g., Redress, Penalty, etc."
            />
          </div>

          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-sm text-slate-600">
              Adjusted Points: <span className="font-bold text-lg text-blue-600">{calculatedPoints.toFixed(1)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-lg">
          <div>
            {currentAdjustment && (
              <button
                onClick={handleDelete}
                disabled={saving}
                className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition disabled:opacity-50"
              >
                Remove Adjustment
              </button>
            )}
          </div>
          <div className="flex space-x-2">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Adjustment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditRaceMultiplierModal({ isOpen, onClose, raceName, currentMultiplier, onSave }: EditRaceMultiplierModalProps) {
  const [multiplier, setMultiplier] = useState<string>(currentMultiplier.toString());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMultiplier(currentMultiplier.toString());
  }, [currentMultiplier]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(parseFloat(multiplier));
      onClose();
    } catch (error) {
      console.error('Error saving race multiplier:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">Set Race Multiplier</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <p className="text-sm text-slate-600">Race: <span className="font-semibold text-slate-800">{raceName}</span></p>
            <p className="text-xs text-slate-500 mt-2">
              This multiplier applies to ALL boats in this race across ALL rating systems.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Points Multiplier
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={multiplier}
              onChange={(e) => setMultiplier(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="1.0"
            />
            <p className="text-xs text-slate-500 mt-1">
              Common values: 1.0 (normal), 1.5 (distance race), 2.0 (double points)
            </p>
          </div>

          <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
            <p className="text-sm text-blue-800">
              <strong>Example:</strong> If a boat finishes 3rd (3 points) with a {parseFloat(multiplier || '1')}x multiplier,
              they will receive {(3 * parseFloat(multiplier || '1')).toFixed(1)} points.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-2 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-lg">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Multiplier'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface SeriesDisplay {
  regattaId: string;
  regattaName: string;
  resultsBySystem: Map<string, { races: Race[]; boats: any[] }>;
}

interface RegattaWithRaces {
  id: string;
  name: string;
  start_date: string;
  races: Race[];
}

export default function ResultsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const raceId = searchParams.get('race');
  const regattaId = searchParams.get('regatta');

  const [race, setRace] = useState<Race | null>(null);
  const [resultRows, setResultRows] = useState<ResultRow[]>([]);
  const [seriesDisplay, setSeriesDisplay] = useState<SeriesDisplay | null>(null);
  const [regattasList, setRegattasList] = useState<RegattaWithRaces[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSystems, setSelectedSystems] = useState<string[]>(Array.from(RATING_SYSTEMS));
  const [adjustments, setAdjustments] = useState<Map<string, PointAdjustment>>(new Map());
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    boatId: string;
    boatName: string;
    raceId: string;
    raceName: string;
    system: string;
    originalPoints: number;
  } | null>(null);
  const [raceMultiplierModalOpen, setRaceMultiplierModalOpen] = useState(false);
  const [editingRace, setEditingRace] = useState<{
    raceId: string;
    raceName: string;
    currentMultiplier: number;
  } | null>(null);

  useEffect(() => {
    if (raceId) {
      loadResults();
    } else if (regattaId) {
      loadSeriesResults(true);
    } else {
      loadRegattasList();
    }
  }, [raceId, regattaId]);

  async function loadResults(forceRefresh = false) {
    if (forceRefresh) {
      setLoading(true);
    }

    try {
      const { data: raceData, error: raceError } = await supabase
        .from('races')
        .select('*')
        .eq('id', raceId)
        .maybeSingle();

      if (raceError) {
        console.error('Error loading race:', raceError);
        setLoading(false);
        return;
      }

      if (raceData) setRace(raceData);

      const { data: entriesData, error: entriesError } = await supabase
        .from('race_entries')
        .select('*, boat:boats(*)')
        .eq('race_id', raceId)
        .eq('status', 'finished');

      if (entriesError) {
        console.error('Error loading entries:', entriesError);
        setLoading(false);
        return;
      }

      if (!entriesData || entriesData.length === 0) {
        setLoading(false);
        return;
      }

      const rows: ResultRow[] = [];

      for (const entry of entriesData as any[]) {
        if (entry.id === 'ghost-farr40') continue;
        const { data: resultsData, error: resultsError } = await supabase
          .from('race_results')
          .select('*')
          .eq('race_entry_id', entry.id);

        if (resultsError) {
          console.error('Error loading results for entry:', resultsError);
          continue;
        }

        const resultsMap = new Map<string, RaceResult>();
        resultsData?.forEach(r => resultsMap.set(r.rating_system, r));

        rows.push({
          boat: entry.boat,
          entry,
          results: resultsMap
        });
      }

      setResultRows(rows);
      setLoading(false);
    } catch (error) {
      console.error('Unexpected error loading results:', error);
      setLoading(false);
    }
  }

  async function loadRegattasList() {
    try {
      const { data: regattasData, error: regattasError } = await supabase
        .from('regattas')
        .select('*')
        .order('start_date', { ascending: false });

      if (regattasError) {
        console.error('Error loading regattas:', regattasError);
        setLoading(false);
        return;
      }

      if (!regattasData) {
        setLoading(false);
        return;
      }

      const regattasWithRaces: RegattaWithRaces[] = [];

      for (const regatta of regattasData) {
        const { data: racesData, error: racesError } = await supabase
          .from('races')
          .select('*')
          .eq('regatta_id', regatta.id)
          .eq('status', 'completed')
          .order('race_date', { ascending: true })
          .order('race_number', { ascending: true });

        if (racesError) {
          console.error('Error loading races:', racesError);
          continue;
        }

        if (racesData && racesData.length > 0) {
          regattasWithRaces.push({
            id: regatta.id,
            name: regatta.name,
            start_date: regatta.start_date,
            races: racesData
          });
        }
      }

      setRegattasList(regattasWithRaces);
      setLoading(false);
    } catch (error) {
      console.error('Unexpected error loading regattas list:', error);
      setLoading(false);
    }
  }

  async function loadAdjustments() {
    if (!regattaId) return;

    try {
      const { data, error } = await supabase
        .from('series_point_adjustments')
        .select('*')
        .eq('regatta_id', regattaId);

      if (error) {
        console.error('Error loading adjustments:', error);
        return;
      }

      const adjustmentsMap = new Map<string, PointAdjustment>();
      data?.forEach(adj => {
        const key = `${adj.boat_id}-${adj.race_id}-${adj.rating_system}`;
        adjustmentsMap.set(key, adj);
      });
      setAdjustments(adjustmentsMap);
    } catch (error) {
      console.error('Error loading adjustments:', error);
    }
  }

  async function loadSeriesResults(forceRefresh = false) {
    if (forceRefresh) {
      setLoading(true);

      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

        await fetch(`${supabaseUrl}/functions/v1/calculate-series-results`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${anonKey}`
          },
          body: JSON.stringify({ regattaId })
        });
      } catch (error) {
        console.error('Error recalculating series results:', error);
      }
    }

    await loadAdjustments();

    try {
      const { data: regattaData, error: regattaError } = await supabase
        .from('regattas')
        .select('*')
        .eq('id', regattaId)
        .maybeSingle();

      if (regattaError) {
        console.error('Error loading regatta:', regattaError);
        setLoading(false);
        return;
      }

      if (!regattaData) {
        setLoading(false);
        return;
      }

      const { data: racesData, error: racesError } = await supabase
        .from('races')
        .select('*')
        .eq('regatta_id', regattaId)
        .eq('status', 'completed')
        .order('race_date', { ascending: true })
        .order('race_number', { ascending: true });

      if (racesError) {
        console.error('Error loading races:', racesError);
        setLoading(false);
        return;
      }

      if (!racesData || racesData.length === 0) {
        setLoading(false);
        return;
      }

      const raceIds = racesData.map(r => r.id);

      const { data: entriesData, error: entriesError } = await supabase
        .from('race_entries')
        .select('*, boat:boats(*)')
        .in('race_id', raceIds);

      if (entriesError) {
        console.error('Error loading entries:', entriesError);
        setLoading(false);
        return;
      }

      const { data: resultsData, error: resultsError } = await supabase
        .from('race_results')
        .select('*')
        .in('race_entry_id', entriesData?.map(e => e.id) || []);

      if (resultsError) {
        console.error('Error loading results:', resultsError);
        setLoading(false);
        return;
      }

      const resultsBySystem = new Map<string, Map<string, any>>();

      for (const system of RATING_SYSTEMS) {
        const boatsMap = new Map<string, any>();

        const systemResults = resultsData?.filter(r => r.rating_system === system) || [];

        for (const entry of entriesData || []) {
          const boat = entry.boat;
          if (!boatsMap.has(boat.id)) {
            boatsMap.set(boat.id, {
              boat,
              raceScores: new Map<string, number>(),
              totalPoints: 0,
              position: 0
            });
          }

          const boatData = boatsMap.get(boat.id)!;
          const entryResults = systemResults.filter(r => r.race_entry_id === entry.id);

          for (const result of entryResults) {
            const originalPoints = result.position || 0;
            const race = racesData.find(r => r.id === entry.race_id);
            const raceMultiplier = race?.points_multiplier || 1.0;

            const pointsAfterRaceMultiplier = originalPoints * raceMultiplier;

            const adjKey = `${boat.id}-${entry.race_id}-${system}`;
            const adjustment = adjustments.get(adjKey);

            const finalPoints = adjustment?.adjusted_points
              ? (adjustment.adjustment_type === 'multiplier'
                  ? pointsAfterRaceMultiplier * adjustment.adjustment_value
                  : adjustment.adjustment_value)
              : pointsAfterRaceMultiplier;

            if (!adjustment && originalPoints > 0) {
              const newAdj: PointAdjustment = {
                id: '',
                regatta_id: regattaId,
                boat_id: boat.id,
                race_id: entry.race_id,
                rating_system: system,
                adjustment_type: 'multiplier',
                adjustment_value: 1.0,
                original_points: originalPoints,
                adjusted_points: pointsAfterRaceMultiplier,
                reason: '',
                adjusted_by: ''
              };
              adjustments.set(adjKey, newAdj);
            }

            boatData.raceScores.set(entry.race_id, finalPoints);
            boatData.totalPoints += finalPoints;
          }
        }

        const boats = Array.from(boatsMap.values())
          .filter(b => b.raceScores.size > 0)
          .sort((a, b) => a.totalPoints - b.totalPoints)
          .map((b, idx) => ({ ...b, position: idx + 1 }));

        if (boats.length > 0) {
          resultsBySystem.set(system, {
            races: racesData,
            boats
          });
        }
      }

      setSeriesDisplay({
        regattaId,
        regattaName: regattaData.name,
        resultsBySystem
      });

      setLoading(false);
    } catch (error) {
      console.error('Unexpected error loading series results:', error);
      setLoading(false);
    }
  }

  function formatTime(seconds: number | null): string {
    if (!seconds && seconds !== 0) return '-';
    const isNegative = seconds < 0;
    const absSeconds = Math.abs(seconds);
    const h = Math.floor(absSeconds / 3600);
    const m = Math.floor((absSeconds % 3600) / 60);
    const s = Math.floor(absSeconds % 60);
    const sign = isNegative ? '-' : '';
    return `${sign}${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  function formatFinishTime(finishTime: string | null): string {
    if (!finishTime) return '-';
    return new Date(finishTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  }

  function getResultsForSystem(system: string): { row: ResultRow; result: RaceResult; finishOrder: number }[] {
    const results: { row: ResultRow; result: RaceResult; finishOrder: number }[] = [];

    const sortedByFinish = [...resultRows].sort((a, b) => {
      const aTime = a.entry.finish_time ? new Date(a.entry.finish_time).getTime() : Infinity;
      const bTime = b.entry.finish_time ? new Date(b.entry.finish_time).getTime() : Infinity;
      return aTime - bTime;
    });

    const finishOrderMap = new Map<string, number>();
    sortedByFinish.forEach((row, idx) => {
      finishOrderMap.set(row.boat.id, idx + 1);
    });

    resultRows.forEach(row => {
      const result = row.results.get(system);
      if (result) {
        results.push({ row, result, finishOrder: finishOrderMap.get(row.boat.id) || 0 });
      }
    });

    return results.sort((a, b) => (a.result.position || 999) - (b.result.position || 999));
  }

  function parseImpliedWind(ratingUsed: string | null): string {
    if (!ratingUsed) return '-';
    const match = ratingUsed.match(/IWS:\s*([\d.]+)/);
    return match ? parseFloat(match[1]).toFixed(2) : '-';
  }

  function formatSecondsToMMSS(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  function calculateSecondsBehind(leaderCorrected: number, thisCorrected: number): string {
    const diff = thisCorrected - leaderCorrected;
    if (diff <= 0) return '0:00';
    return formatSecondsToMMSS(diff);
  }

  function exportSystemToCSV(system: string) {
    const results = getResultsForSystem(system);
    if (results.length === 0) return;

    const leaderCorrected = results[0]?.result.corrected_seconds || 0;
    const isPCS = system === 'PCS Indexed Wind';

    const data = results.map(({ row, result, finishOrder }) => {
      const baseData: Record<string, unknown> = {
        'Pos': result.position,
        'Sail': row.boat.sail_number,
        'Boat': `${row.boat.boat_name} (${row.boat.class})`,
        'Skipper': formatOwnerName(row.boat.owner_name) + (row.boat.yacht_club ? ` (${row.boat.yacht_club})` : ''),
      };

      if (isPCS) {
        baseData['Implied Wind'] = parseImpliedWind(result.rating_used) + ' kts';
        baseData['Fin. Order'] = finishOrder;
      } else {
        baseData['Rating'] = result.rating_used || '-';
      }

      return {
        ...baseData,
        'Finish': formatFinishTime(row.entry.finish_time),
        'Elapsed': formatTime(row.entry.elapsed_seconds),
        'Corrected': formatTime(result.corrected_seconds),
        'Seconds Behind': calculateSecondsBehind(leaderCorrected, result.corrected_seconds || 0),
        'Points': result.points
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, getSystemDisplayName(system).substring(0, 31));
    XLSX.writeFile(wb, `${race?.race_name}_${system.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
  }

  function exportAllToExcel() {
    const wb = XLSX.utils.book_new();

    selectedSystems.forEach(system => {
      const results = getResultsForSystem(system);
      if (results.length === 0) return;

      const leaderCorrected = results[0]?.result.corrected_seconds || 0;
      const isPCS = system === 'PCS Indexed Wind';

      const data = results.map(({ row, result, finishOrder }) => {
        const baseData: Record<string, unknown> = {
          'Pos': result.position,
          'Sail': row.boat.sail_number,
          'Boat': `${row.boat.boat_name} (${row.boat.class})`,
          'Skipper': formatOwnerName(row.boat.owner_name) + (row.boat.yacht_club ? ` (${row.boat.yacht_club})` : ''),
        };

        if (isPCS) {
          baseData['Implied Wind'] = parseImpliedWind(result.rating_used) + ' kts';
          baseData['Fin. Order'] = finishOrder;
        } else {
          baseData['Rating'] = result.rating_used || '-';
        }

        return {
          ...baseData,
          'Finish': formatFinishTime(row.entry.finish_time),
          'Elapsed': formatTime(row.entry.elapsed_seconds),
          'Corrected': formatTime(result.corrected_seconds),
          'Seconds Behind': calculateSecondsBehind(leaderCorrected, result.corrected_seconds || 0),
          'Points': result.points
        };
      });

      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, getSystemDisplayName(system).substring(0, 31));
    });

    XLSX.writeFile(wb, `${race?.race_name}_all_systems.xlsx`);
  }

  function exportToPDF() {
    const doc = new jsPDF({ orientation: 'landscape' });

    selectedSystems.forEach((system, sysIdx) => {
      const systemResults = getResultsForSystem(system);
      if (systemResults.length === 0) return;

      const leaderCorrected = systemResults[0]?.result.corrected_seconds || 0;
      const isPCS = system === 'PCS Indexed Wind';
      const fields = getSystemFieldRequirements(system);

      if (sysIdx > 0) {
        doc.addPage();
      }

      let yPos = 15;

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text(race?.race_name || 'Race Results', 14, yPos);
      yPos += 10;

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(59, 130, 246);
      const systemDisplayName = getSystemDisplayName(system);
      doc.text(systemDisplayName, 14, yPos);
      const systemWidth = doc.getTextWidth(systemDisplayName);

      const formula = getSystemFormula(system);
      doc.setTextColor(180, 130, 50);
      doc.setFont('courier', 'normal');
      doc.setFontSize(11);
      doc.text(formula, 14 + systemWidth + 8, yPos);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      yPos += 8;

      doc.setFontSize(10);
      const infoParts: string[] = [];
      infoParts.push(`Start: ${race?.actual_start ? new Date(race.actual_start).toLocaleString() : '-'}`);
      if (fields.showDistance) {
        infoParts.push(`Distance: ${race?.course_distance}nm`);
      }
      if (fields.showCourseType) {
        infoParts.push(`Course: ${race?.course_type}`);
      }
      if (fields.showWind) {
        infoParts.push(`Wind: ${race?.wind_category}`);
      }
      doc.text(infoParts.join('    '), 14, yPos);
      yPos += 10;

      const headers = isPCS
        ? ['Pos', 'Sail', 'Boat', 'Skipper', 'Implied', 'Fin Ord', 'Finish', 'Elapsed', 'Corrected', 'Sec/Mi', 'Pts']
        : ['Pos', 'Sail', 'Boat', 'Skipper', 'Rating', 'Finish', 'Elapsed', 'Corrected', 'Sec/Mi', 'Pts'];

      const tableData = systemResults.map(({ row, result, finishOrder }) => {
        const skipper = formatOwnerName(row.boat.owner_name) + (row.boat.yacht_club ? ` (${row.boat.yacht_club})` : '');
        if (isPCS) {
          return [
            result.position?.toString() || '-',
            row.boat.sail_number,
            row.boat.boat_name ? `${row.boat.boat_name} (${row.boat.class})` : row.boat.class,
            skipper,
            parseImpliedWind(result.rating_used) + ' kts',
            finishOrder.toString(),
            formatFinishTime(row.entry.finish_time),
            formatTime(row.entry.elapsed_seconds),
            formatTime(result.corrected_seconds),
            calculateSecondsBehind(leaderCorrected, result.corrected_seconds || 0),
            result.points?.toString() || '-'
          ];
        }
        return [
          result.position?.toString() || '-',
          row.boat.sail_number,
          row.boat.boat_name ? `${row.boat.boat_name} (${row.boat.class})` : row.boat.class,
          skipper,
          result.rating_used || '-',
          formatFinishTime(row.entry.finish_time),
          formatTime(row.entry.elapsed_seconds),
          formatTime(result.corrected_seconds),
          calculateSecondsBehind(leaderCorrected, result.corrected_seconds || 0),
          result.points?.toString() || '-'
        ];
      });

      const columnStyles = isPCS
        ? {
            0: { cellWidth: 12 },
            1: { cellWidth: 16 },
            2: { cellWidth: 38 },
            3: { cellWidth: 28 },
            4: { cellWidth: 18 },
            5: { cellWidth: 14 },
            6: { cellWidth: 20 },
            7: { cellWidth: 20 },
            8: { cellWidth: 22 },
            9: { cellWidth: 16 },
            10: { cellWidth: 12 }
          }
        : {
            0: { cellWidth: 12 },
            1: { cellWidth: 18 },
            2: { cellWidth: 42 },
            3: { cellWidth: 30 },
            4: { cellWidth: 22 },
            5: { cellWidth: 22 },
            6: { cellWidth: 22 },
            7: { cellWidth: 22 },
            8: { cellWidth: 20 },
            9: { cellWidth: 15 }
          };

      autoTable(doc, {
        startY: yPos,
        head: [headers],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [51, 65, 85], fontSize: 8 },
        bodyStyles: { fontSize: 7 },
        columnStyles
      });
    });

    doc.save(`${race?.race_name}_results.pdf`);
  }

  function toggleSystem(system: string) {
    if (selectedSystems.includes(system)) {
      setSelectedSystems(selectedSystems.filter(s => s !== system));
    } else {
      setSelectedSystems([...selectedSystems, system]);
    }
  }

  function selectAll() {
    setSelectedSystems(Array.from(RATING_SYSTEMS));
  }

  function selectNone() {
    setSelectedSystems([]);
  }

  function openEditModal(boatId: string, boatName: string, raceId: string, raceName: string, system: string, originalPoints: number) {
    setEditingCell({ boatId, boatName, raceId, raceName, system, originalPoints });
    setEditModalOpen(true);
  }

  async function saveAdjustment(adjustmentType: 'multiplier' | 'override', value: number, reason: string) {
    if (!editingCell || !regattaId || !seriesDisplay) return;

    const { boatId, raceId, system, originalPoints } = editingCell;

    const races = seriesDisplay.resultsBySystem.get(system)?.races || [];
    const race = races.find(r => r.id === raceId);
    const raceMultiplier = race?.points_multiplier || 1.0;
    const pointsAfterRaceMultiplier = originalPoints * raceMultiplier;

    const adjustedPoints = adjustmentType === 'multiplier'
      ? pointsAfterRaceMultiplier * value
      : value;

    const adjKey = `${boatId}-${raceId}-${system}`;
    const existingAdjustment = adjustments.get(adjKey);

    try {
      if (existingAdjustment && existingAdjustment.id) {
        const { error } = await supabase
          .from('series_point_adjustments')
          .update({
            adjustment_type: adjustmentType,
            adjustment_value: value,
            adjusted_points: adjustedPoints,
            reason
          })
          .eq('id', existingAdjustment.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('series_point_adjustments')
          .insert({
            regatta_id: regattaId,
            boat_id: boatId,
            race_id: raceId,
            rating_system: system,
            adjustment_type: adjustmentType,
            adjustment_value: value,
            original_points: originalPoints,
            adjusted_points: adjustedPoints,
            reason
          });

        if (error) throw error;
      }

      await loadSeriesResults(false);
    } catch (error) {
      console.error('Error saving adjustment:', error);
      throw error;
    }
  }

  async function deleteAdjustment() {
    if (!editingCell) return;

    const { boatId, raceId, system } = editingCell;
    const adjKey = `${boatId}-${raceId}-${system}`;
    const existingAdjustment = adjustments.get(adjKey);

    if (!existingAdjustment) return;

    try {
      const { error } = await supabase
        .from('series_point_adjustments')
        .delete()
        .eq('id', existingAdjustment.id);

      if (error) throw error;

      await loadSeriesResults(false);
    } catch (error) {
      console.error('Error deleting adjustment:', error);
      throw error;
    }
  }

  function openRaceMultiplierModal(raceId: string, raceName: string, currentMultiplier: number) {
    setEditingRace({ raceId, raceName, currentMultiplier });
    setRaceMultiplierModalOpen(true);
  }

  async function saveRaceMultiplier(multiplier: number) {
    if (!editingRace) return;

    try {
      const { error } = await supabase
        .from('races')
        .update({ points_multiplier: multiplier })
        .eq('id', editingRace.raceId);

      if (error) throw error;

      await loadSeriesResults(false);
    } catch (error) {
      console.error('Error saving race multiplier:', error);
      throw error;
    }
  }

  function exportSeriesToPDF() {
    if (!seriesDisplay) return;

    const doc = new jsPDF({ orientation: 'landscape' });
    let firstPage = true;

    for (const [system, systemData] of seriesDisplay.resultsBySystem.entries()) {
      if (!selectedSystems.includes(system) || !systemData.boats || systemData.boats.length === 0) continue;

      if (!firstPage) {
        doc.addPage();
      }
      firstPage = false;

      let yPos = 15;

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text(seriesDisplay.regattaName, 14, yPos);
      yPos += 10;

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(59, 130, 246);
      const systemDisplayName = getSystemDisplayName(system);
      doc.text(systemDisplayName, 14, yPos);
      const systemWidth = doc.getTextWidth(systemDisplayName);

      const formula = getSystemFormula(system);
      doc.setTextColor(180, 130, 50);
      doc.setFont('courier', 'normal');
      doc.setFontSize(11);
      doc.text(formula, 14 + systemWidth + 8, yPos);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      yPos += 8;

      const races = systemData.races || [];
      const boats = systemData.boats || [];

      const headers = ['Sail #', 'Boat', 'Skipper', ...races.map((_, idx) => `Race ${idx + 1}`), 'Points', 'Pos'];

      const tableData = boats.map(boatData => [
        boatData.boat.sail_number,
        boatData.boat.boat_name ? `${boatData.boat.boat_name} (${boatData.boat.class})` : boatData.boat.class,
        formatOwnerName(boatData.boat.owner_name) + (boatData.boat.yacht_club ? ` (${boatData.boat.yacht_club})` : ''),
        ...races.map(race => boatData.raceScores.get(race.id) || '-'),
        boatData.totalPoints.toString(),
        boatData.position.toString()
      ]);

      const columnStyles: Record<number, any> = {
        0: { cellWidth: 16 },
        1: { cellWidth: 45 },
        2: { cellWidth: 35 }
      };

      races.forEach((_, idx) => {
        columnStyles[3 + idx] = { cellWidth: 14 };
      });
      columnStyles[3 + races.length] = { cellWidth: 14 };
      columnStyles[3 + races.length + 1] = { cellWidth: 12 };

      autoTable(doc, {
        startY: yPos,
        head: [headers],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [51, 65, 85], fontSize: 9 },
        bodyStyles: { fontSize: 8 },
        columnStyles
      });
    }

    doc.save(`${seriesDisplay.regattaName}_series_results.pdf`);
  }

  if (loading) {
    return <div className="text-center py-8">Loading results...</div>;
  }

  if (!race && !seriesDisplay && regattasList.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600 mb-4">No completed races available</p>
        <p className="text-sm text-slate-500">Complete races from the Regattas page to see results here</p>
      </div>
    );
  }

  if (!race && !seriesDisplay && regattasList.length > 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Results Archive</h1>
          <p className="text-slate-600">View past regatta series results and individual race results</p>
        </div>

        <div className="space-y-4">
          {regattasList.map(regatta => (
            <div key={regatta.id} className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-slate-800 text-white px-6 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold">{regatta.name}</h2>
                    <p className="text-sm text-slate-300 mt-1">
                      {new Date(regatta.start_date).toLocaleDateString()} • {regatta.races.length} race{regatta.races.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate(`/results?regatta=${regatta.id}`)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    View Series Results
                  </button>
                </div>
              </div>

              <div className="p-6">
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Individual Race Results</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {regatta.races.map((race, idx) => (
                    <button
                      key={race.id}
                      onClick={() => navigate(`/results?race=${race.id}`)}
                      className="flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition text-left"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{race.race_name}</p>
                        <p className="text-sm text-slate-500">
                          {race.race_date ? new Date(race.race_date).toLocaleDateString() : 'No date'}
                        </p>
                      </div>
                      <span className="text-blue-600 font-semibold">View →</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (seriesDisplay) {
    const currentAdjustment = editingCell
      ? adjustments.get(`${editingCell.boatId}-${editingCell.raceId}-${editingCell.system}`)
      : null;

    return (
      <div className="space-y-6">
        <EditPointsModal
          isOpen={editModalOpen}
          onClose={() => {
            setEditModalOpen(false);
            setEditingCell(null);
          }}
          boatName={editingCell?.boatName || ''}
          raceName={editingCell?.raceName || ''}
          originalPoints={editingCell?.originalPoints || 0}
          currentAdjustment={currentAdjustment || null}
          onSave={saveAdjustment}
          onDelete={deleteAdjustment}
        />

        <EditRaceMultiplierModal
          isOpen={raceMultiplierModalOpen}
          onClose={() => {
            setRaceMultiplierModalOpen(false);
            setEditingRace(null);
          }}
          raceName={editingRace?.raceName || ''}
          currentMultiplier={editingRace?.currentMultiplier || 1.0}
          onSave={saveRaceMultiplier}
        />

        <button
          onClick={() => navigate('/regattas')}
          className="flex items-center space-x-2 px-4 py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Regattas</span>
        </button>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 mb-2">{seriesDisplay.regattaName}</h1>
            <p className="text-slate-600">Race-by-race standings with overall totals</p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => loadSeriesResults(true)}
              disabled={loading}
              className="flex items-center space-x-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={exportSeriesToPDF}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print PDF</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Select Rating Systems to Display</h2>
            <div className="flex space-x-2">
              <button onClick={selectAll} className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                Select All
              </button>
              <button onClick={selectNone} className="px-3 py-1 text-sm bg-slate-100 text-slate-700 rounded hover:bg-slate-200">
                Clear All
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {Array.from(RATING_SYSTEMS).map(system => (
              <label key={system} className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedSystems.includes(system)}
                  onChange={() => toggleSystem(system)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-sm text-slate-700">{getSystemDisplayName(system)}</span>
              </label>
            ))}
          </div>
        </div>

        {Array.from(seriesDisplay.resultsBySystem.entries()).map(([system, systemData]) => {
          if (!selectedSystems.includes(system) || !systemData.boats || systemData.boats.length === 0) return null;

          const races = systemData.races || [];
          const boats = systemData.boats || [];

          return (
            <div key={system} className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-slate-800 text-white px-6 py-4">
                <div className="flex items-center space-x-4">
                  <h3 className="text-xl font-bold text-blue-300">{getSystemDisplayName(system)}</h3>
                  <span className="px-3 py-1 bg-slate-700 rounded text-sm font-mono text-amber-300">
                    {getSystemFormula(system)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Sail #</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Boat</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Skipper</th>
                      {races.map((race, idx) => {
                        const multiplier = race.points_multiplier || 1.0;
                        const hasMultiplier = multiplier !== 1.0;

                        return (
                          <th key={race.id} className="px-3 py-3 text-center text-sm font-semibold text-slate-700 whitespace-nowrap">
                            <div className="flex flex-col items-center space-y-1">
                              <button
                                onClick={() => navigate(`/race/${race.id}`)}
                                className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                              >
                                Race {idx + 1}
                              </button>
                              <button
                                onClick={() => openRaceMultiplierModal(race.id, `Race ${idx + 1}`, multiplier)}
                                className={`text-xs px-2 py-0.5 rounded transition ${
                                  hasMultiplier
                                    ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                                title={`Click to set race multiplier (currently ${multiplier}x)`}
                              >
                                {multiplier}x
                              </button>
                            </div>
                          </th>
                        );
                      })}
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Points</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-slate-700">Pos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {boats.map((boatData, rowIdx) => (
                      <tr key={boatData.boat.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="px-4 py-3 text-sm font-bold text-slate-800">{boatData.boat.sail_number}</td>
                        <td className="px-4 py-3 text-sm text-slate-800">
                          {boatData.boat.boat_name ? `${boatData.boat.boat_name} (${boatData.boat.class})` : boatData.boat.class}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600">
                          {formatOwnerName(boatData.boat.owner_name)}
                          {boatData.boat.yacht_club && <span className="text-slate-400"> ({boatData.boat.yacht_club})</span>}
                        </td>
                        {races.map((race, idx) => {
                          const points = boatData.raceScores.get(race.id);
                          const adjKey = `${boatData.boat.id}-${race.id}-${system}`;
                          const adjustment = adjustments.get(adjKey);

                          return (
                            <td key={race.id} className="px-3 py-3 text-sm text-center text-slate-700 font-semibold">
                              <div className="flex items-center justify-center space-x-1 group">
                                <span className={adjustment ? 'text-amber-600' : ''}>
                                  {points || '-'}
                                </span>
                                {points && points !== '-' && (
                                  <button
                                    onClick={() => openEditModal(
                                      boatData.boat.id,
                                      boatData.boat.boat_name || boatData.boat.class,
                                      race.id,
                                      `Race ${idx + 1}`,
                                      system,
                                      adjustment?.original_points ?? points
                                    )}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-600 transition"
                                    title={adjustment ? `Adjusted: ${adjustment.reason}` : 'Edit points'}
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-sm text-right font-bold text-slate-800">{boatData.totalPoints}</td>
                        <td className="px-4 py-3 text-sm text-center font-bold text-blue-600">{boatData.position}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/regattas')}
        className="flex items-center space-x-2 px-4 py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Regattas</span>
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">{race.race_name}</h1>
          <div className="flex items-center space-x-4 text-slate-600">
            <span className="flex items-center space-x-1">
              <Clock className="w-4 h-4" />
              <span>Start: {race.actual_start ? new Date(race.actual_start).toLocaleTimeString() : 'Not started'}</span>
            </span>
            <span className="flex items-center space-x-1">
              <Navigation className="w-4 h-4" />
              <span>{race.course_distance}nm</span>
            </span>
            <span className="flex items-center space-x-1">
              <Wind className="w-4 h-4" />
              <span>{race.course_type}</span>
            </span>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => loadResults(true)}
            disabled={loading}
            className="flex items-center space-x-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={exportToPDF}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print PDF</span>
          </button>
          <button
            onClick={exportAllToExcel}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
          >
            <Download className="w-4 h-4" />
            <span>Export All</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">Select Rating Systems to Display</h2>
          <div className="flex space-x-2">
            <button onClick={selectAll} className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
              Select All
            </button>
            <button onClick={selectNone} className="px-3 py-1 text-sm bg-slate-100 text-slate-700 rounded hover:bg-slate-200">
              Clear All
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from(RATING_SYSTEMS).map(system => (
            <label key={system} className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedSystems.includes(system)}
                onChange={() => toggleSystem(system)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="text-sm text-slate-700">{getSystemDisplayName(system)}</span>
            </label>
          ))}
        </div>
      </div>

      {resultRows.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <p className="text-slate-600">No results available yet</p>
        </div>
      ) : (
        <div className="space-y-8">
          {selectedSystems.map(system => {
            const systemResults = getResultsForSystem(system);
            if (systemResults.length === 0) return null;

            const leaderCorrected = systemResults[0]?.result.corrected_seconds || 0;

            return (
              <div key={system} className="bg-white rounded-lg shadow-md overflow-hidden">
                <div className="bg-slate-800 text-white px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-4">
                        <h3 className="text-xl font-bold text-blue-300">{getSystemDisplayName(system)}</h3>
                        <span className="px-3 py-1 bg-slate-700 rounded text-sm font-mono text-amber-300">
                          {getSystemFormula(system)}
                        </span>
                      </div>
                      {(() => {
                        const fields = getSystemFieldRequirements(system);
                        const items: React.ReactNode[] = [];

                        items.push(
                          <span key="start" className="flex items-center space-x-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>Start: {race.actual_start ? new Date(race.actual_start).toLocaleString() : '-'}</span>
                          </span>
                        );

                        if (fields.showDistance) {
                          items.push(
                            <span key="dist" className="flex items-center space-x-1">
                              <Ruler className="w-3.5 h-3.5 text-slate-400" />
                              <span>Distance: {race.course_distance}nm</span>
                            </span>
                          );
                        }

                        if (fields.showCourseType) {
                          items.push(
                            <span key="course" className="flex items-center space-x-1">
                              <Navigation className="w-3.5 h-3.5 text-slate-400" />
                              <span>Course: {race.course_type}</span>
                            </span>
                          );
                        }

                        if (fields.showWind) {
                          items.push(
                            <span key="wind" className="flex items-center space-x-1">
                              <Wind className="w-3.5 h-3.5 text-slate-400" />
                              <span>Wind: {race.wind_category}</span>
                            </span>
                          );
                        }

                        return (
                          <div className="flex items-center space-x-4 text-sm text-slate-300 mt-1">
                            {items}
                          </div>
                        );
                      })()}
                    </div>
                    <button
                      onClick={() => exportSystemToCSV(system)}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-slate-700 text-white text-sm rounded hover:bg-slate-600 transition"
                    >
                      <Download className="w-3 h-3" />
                      <span>CSV Export</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Pos</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Sail</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Boat</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Skipper</th>
                        {system === 'PCS Indexed Wind' ? (
                          <>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Implied<br/>Wind</th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Fin. Order</th>
                          </>
                        ) : (
                          <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Rating</th>
                        )}
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Finish</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Elapsed</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Corrected</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Seconds Behind</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {systemResults.map(({ row, result, finishOrder }, idx) => (
                        <tr key={row.boat.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                          <td className="px-4 py-3 text-sm font-bold text-slate-800">{result.position}</td>
                          <td className="px-4 py-3 text-sm text-slate-700">{row.boat.sail_number}</td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {row.boat.boat_name ? `${row.boat.boat_name} (${row.boat.class})` : row.boat.class}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            {formatOwnerName(row.boat.owner_name)}
                            {row.boat.yacht_club && <span className="text-slate-400"> ({row.boat.yacht_club})</span>}
                          </td>
                          {system === 'PCS Indexed Wind' ? (
                            <>
                              <td className="px-4 py-3 text-sm font-mono text-slate-700">
                                {parseImpliedWind(result.rating_used)} kts
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-700 text-center">{finishOrder}</td>
                            </>
                          ) : (
                            <td className="px-4 py-3 text-sm font-mono text-blue-600 font-medium">
                              {result.rating_used || '-'}
                            </td>
                          )}
                          <td className="px-4 py-3 text-sm font-mono text-slate-700">
                            {formatFinishTime(row.entry.finish_time)}
                          </td>
                          <td className="px-4 py-3 text-sm font-mono text-slate-700">
                            {formatTime(row.entry.elapsed_seconds)}
                          </td>
                          <td className="px-4 py-3 text-sm font-mono text-slate-700">
                            {formatTime(result.corrected_seconds)}
                          </td>
                          <td className="px-4 py-3 text-sm font-mono text-slate-600">
                            {calculateSecondsBehind(leaderCorrected, result.corrected_seconds || 0)}
                          </td>
                          <td className="px-4 py-3 text-sm font-semibold text-slate-700">{result.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
