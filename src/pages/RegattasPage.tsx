import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Plus, Calendar, MapPin, Flag, Trash2, ArrowLeft } from 'lucide-react';
import type { Regatta, Race } from '../lib/types';
import { COURSE_TYPES, WIND_CATEGORIES_5 } from '../lib/types';

export default function RegattasPage() {
  const navigate = useNavigate();
  const [regattas, setRegattas] = useState<Regatta[]>([]);
  const [races, setRaces] = useState<Record<string, Race[]>>({});
  const [loading, setLoading] = useState(true);
  const [showNewRegattaForm, setShowNewRegattaForm] = useState(false);
  const [showNewRaceForm, setShowNewRaceForm] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    start_date: '',
    end_date: '',
    location: '',
    description: '',
    scoring_method: 'low_point',
    num_throwouts: 0
  });
  const [raceFormData, setRaceFormData] = useState({
    race_name: '',
    race_date: '',
    course_type: 'RANDOM LEG',
    course_distance: 10,
    wind_category: 'Medium (9-15)',
    wind_speed: 12,
    uses_spinnaker: true,
    scheduled_start: ''
  });

  useEffect(() => {
    loadRegattas();
  }, []);

  async function loadRegattas() {
    const { data } = await supabase
      .from('regattas')
      .select('*')
      .order('start_date', { ascending: false });

    if (data) {
      setRegattas(data);

      const racesData: Record<string, Race[]> = {};
      for (const regatta of data) {
        const { data: regattaRaces } = await supabase
          .from('races')
          .select('*')
          .eq('regatta_id', regatta.id)
          .order('race_number');

        racesData[regatta.id] = regattaRaces || [];
      }
      setRaces(racesData);
    }

    setLoading(false);
  }

  async function handleCreateRegatta(e: React.FormEvent) {
    e.preventDefault();

    const { error } = await supabase.from('regattas').insert([{
      ...formData,
      status: 'upcoming',
      num_races: 0
    }]);

    if (error) {
      alert(`Error creating regatta: ${error.message}`);
    } else {
      setShowNewRegattaForm(false);
      setFormData({
        name: '',
        start_date: '',
        end_date: '',
        location: '',
        description: '',
        scoring_method: 'low_point',
        num_throwouts: 0
      });
      loadRegattas();
    }
  }

  async function handleCreateRace(e: React.FormEvent, regattaId: string) {
    e.preventDefault();

    const currentRaces = races[regattaId] || [];
    const raceNumber = currentRaces.length + 1;

    const raceData = {
      regatta_id: regattaId,
      race_number: raceNumber,
      race_name: raceFormData.race_name,
      race_date: raceFormData.race_date,
      course_type: raceFormData.course_type,
      course_distance: raceFormData.course_distance,
      wind_category: raceFormData.wind_category,
      wind_speed: raceFormData.wind_speed,
      uses_spinnaker: raceFormData.uses_spinnaker,
      scheduled_start: raceFormData.scheduled_start || null,
      status: 'scheduled',
      scratch_boat_id: null
    };

    const { data: newRace, error } = await supabase.from('races').insert([raceData]).select().single();

    if (error) {
      alert(`Error creating race: ${error.message}`);
    } else {
      const boatIds: string[] = [];

      if (currentRaces.length > 0 && newRace) {
        const previousRace = currentRaces[currentRaces.length - 1];

        const { data: previousEntries } = await supabase
          .from('race_entries')
          .select('boat_id')
          .eq('race_id', previousRace.id);

        if (previousEntries && previousEntries.length > 0) {
          const newEntries = previousEntries.map(entry => ({
            race_id: newRace.id,
            boat_id: entry.boat_id,
            status: 'entered'
          }));

          await supabase.from('race_entries').insert(newEntries);
          boatIds.push(...previousEntries.map(e => e.boat_id));
        }
      }

      if (boatIds.length > 0 && newRace) {
        const { data: boatsData } = await supabase
          .from('boats')
          .select('*')
          .in('id', boatIds);

        if (boatsData && boatsData.length > 0) {
          let fastestBoatId: string | null = null;
          let lowestRating: number | null = null;

          for (const boat of boatsData) {
            const pcsData = raceFormData.uses_spinnaker ? boat.pcs_ratings_spin : boat.pcs_ratings_nonspin;
            const courseRating = pcsData?.[raceFormData.course_type];

            if (courseRating) {
              const ratingValues = Object.values(courseRating).filter(
                v => typeof v === 'number' && v > 0
              ) as number[];

              if (ratingValues.length > 0) {
                const minRating = Math.min(...ratingValues);
                if (lowestRating === null || minRating < lowestRating) {
                  lowestRating = minRating;
                  fastestBoatId = boat.id;
                }
              }
            }
          }

          if (fastestBoatId) {
            await supabase
              .from('races')
              .update({ scratch_boat_id: fastestBoatId })
              .eq('id', newRace.id);
          }
        }
      }

      setShowNewRaceForm(null);
      setRaceFormData({
        race_name: '',
        race_date: '',
        course_type: 'RANDOM LEG',
        course_distance: 10,
        wind_category: 'Medium (9-15)',
        wind_speed: 12,
        uses_spinnaker: true,
        scheduled_start: ''
      });
      loadRegattas();
    }
  }

  async function handleDeleteRegatta(regattaId: string, regattaName: string) {
    if (!confirm(`Are you sure you want to delete "${regattaName}"? This will also delete all races and results in this regatta.`)) {
      return;
    }

    const regattaRaces = races[regattaId] || [];
    for (const race of regattaRaces) {
      await supabase.from('race_results').delete().eq('race_entry_id',
        supabase.from('race_entries').select('id').eq('race_id', race.id)
      );
      await supabase.from('race_entries').delete().eq('race_id', race.id);
    }
    await supabase.from('races').delete().eq('regatta_id', regattaId);
    await supabase.from('regattas').delete().eq('id', regattaId);

    loadRegattas();
  }

  async function handleDeleteRace(e: React.MouseEvent, raceId: string, raceName: string) {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm(`Are you sure you want to delete "${raceName}"? This will also delete all entries and results for this race.`)) {
      return;
    }

    const { data: raceData } = await supabase
      .from('races')
      .select('regatta_id')
      .eq('id', raceId)
      .single();

    const { data: entries } = await supabase
      .from('race_entries')
      .select('id')
      .eq('race_id', raceId);

    if (entries && entries.length > 0) {
      const entryIds = entries.map(e => e.id);
      await supabase.from('race_results').delete().in('race_entry_id', entryIds);
    }
    await supabase.from('race_entries').delete().eq('race_id', raceId);
    await supabase.from('races').delete().eq('id', raceId);

    if (raceData?.regatta_id) {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

        await fetch(`${supabaseUrl}/functions/v1/calculate-series-results`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${anonKey}`
          },
          body: JSON.stringify({ regattaId: raceData.regatta_id })
        });
      } catch (error) {
        console.error('Error recalculating series results:', error);
      }
    }

    loadRegattas();
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/')}
        className="flex items-center space-x-2 px-4 py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Regattas</h1>
          <p className="text-slate-600">Manage regatta series and races</p>
        </div>
        <button
          onClick={() => setShowNewRegattaForm(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          <Plus className="w-5 h-5" />
          <span>New Regatta</span>
        </button>
      </div>

      {showNewRegattaForm && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-slate-800 mb-4">Create New Regatta</h2>
          <form onSubmit={handleCreateRegatta} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Scoring Method</label>
                <select
                  value={formData.scoring_method}
                  onChange={(e) => setFormData({ ...formData, scoring_method: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="low_point">Low Point</option>
                  <option value="high_point">High Point</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Throwouts</label>
                <input
                  type="number"
                  min="0"
                  value={formData.num_throwouts}
                  onChange={(e) => setFormData({ ...formData, num_throwouts: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={3}
              />
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowNewRegattaForm(false)}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                Create Regatta
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p className="text-center text-slate-600 py-8">Loading regattas...</p>
      ) : regattas.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <Calendar className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-600 mb-4">No regattas created yet</p>
          <button
            onClick={() => setShowNewRegattaForm(true)}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Create Your First Regatta
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {regattas.map(regatta => (
            <div key={regatta.id} className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold mb-2">{regatta.name}</h2>
                    <div className="flex items-center space-x-6 text-blue-100">
                      <div className="flex items-center space-x-2">
                        <Calendar className="w-4 h-4" />
                        <span>{new Date(regatta.start_date).toLocaleDateString()} - {new Date(regatta.end_date).toLocaleDateString()}</span>
                      </div>
                      {regatta.location && (
                        <div className="flex items-center space-x-2">
                          <MapPin className="w-4 h-4" />
                          <span>{regatta.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      regatta.status === 'upcoming' ? 'bg-green-500' :
                      regatta.status === 'in_progress' ? 'bg-yellow-500' :
                      'bg-slate-500'
                    }`}>
                      {regatta.status}
                    </span>
                    <button
                      onClick={() => navigate(`/results?regatta=${regatta.id}`)}
                      className="px-3 py-1 bg-blue-500/20 hover:bg-blue-500/40 rounded-lg transition text-sm font-medium"
                      title="View series standings"
                    >
                      Series Results
                    </button>
                    <button
                      onClick={() => handleDeleteRegatta(regatta.id, regatta.name)}
                      className="p-2 bg-red-500/20 hover:bg-red-500/40 rounded-lg transition"
                      title="Delete regatta"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-slate-800">
                    Races ({races[regatta.id]?.length || 0})
                  </h3>
                  <button
                    onClick={() => setShowNewRaceForm(regatta.id)}
                    className="flex items-center space-x-2 px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Race</span>
                  </button>
                </div>

                {showNewRaceForm === regatta.id && (
                  <form onSubmit={(e) => handleCreateRace(e, regatta.id)} className="bg-slate-50 p-4 rounded-lg mb-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Race Name</label>
                        <input
                          type="text"
                          required
                          value={raceFormData.race_name}
                          onChange={(e) => setRaceFormData({ ...raceFormData, race_name: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                        <input
                          type="date"
                          required
                          value={raceFormData.race_date}
                          onChange={(e) => setRaceFormData({ ...raceFormData, race_date: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Course Type</label>
                        <select
                          value={raceFormData.course_type}
                          onChange={(e) => setRaceFormData({ ...raceFormData, course_type: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        >
                          {COURSE_TYPES.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Distance (nm)</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={raceFormData.course_distance}
                          onChange={(e) => setRaceFormData({ ...raceFormData, course_distance: parseFloat(e.target.value) })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Wind Category</label>
                        <select
                          value={raceFormData.wind_category}
                          onChange={(e) => setRaceFormData({ ...raceFormData, wind_category: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        >
                          {WIND_CATEGORIES_5.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          <input
                            type="checkbox"
                            checked={raceFormData.uses_spinnaker}
                            onChange={(e) => setRaceFormData({ ...raceFormData, uses_spinnaker: e.target.checked })}
                            className="mr-2"
                          />
                          Uses Spinnaker
                        </label>
                      </div>
                    </div>
                    <div className="flex justify-end space-x-2 mt-4">
                      <button
                        type="button"
                        onClick={() => setShowNewRaceForm(null)}
                        className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-blue-600 text-white rounded-lg text-sm"
                      >
                        Create Race
                      </button>
                    </div>
                  </form>
                )}

                {races[regatta.id]?.length === 0 ? (
                  <p className="text-center text-slate-500 py-8">No races scheduled yet</p>
                ) : (
                  <div className="space-y-2">
                    {races[regatta.id]?.map(race => (
                      <div key={race.id} className="flex items-center space-x-2">
                        <Link
                          to={`/race/${race.id}`}
                          className="flex-1 p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              <Flag className="w-5 h-5 text-blue-600" />
                              <div>
                                <p className="font-medium text-slate-800">{race.race_name}</p>
                                <p className="text-sm text-slate-600">
                                  {race.course_type} • {race.course_distance}nm • {race.wind_category}
                                </p>
                              </div>
                            </div>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              race.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                              race.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                              'bg-green-100 text-green-700'
                            }`}>
                              {race.status}
                            </span>
                          </div>
                        </Link>
                        <button
                          onClick={(e) => handleDeleteRace(e, race.id, race.race_name)}
                          className="p-3 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition"
                          title="Delete race"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
