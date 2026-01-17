import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { formatOwnerName } from '../lib/formatters';
import { Calendar, Ship, Trophy, TrendingUp } from 'lucide-react';
import type { Regatta, Boat } from '../lib/types';

export default function Dashboard() {
  const [regattas, setRegattas] = useState<Regatta[]>([]);
  const [boats, setBoats] = useState<Boat[]>([]);
  const [stats, setStats] = useState({ totalBoats: 0, upcomingRegattas: 0, completedRaces: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    const [regattasRes, boatsRes] = await Promise.all([
      supabase.from('regattas').select('*').order('start_date', { ascending: false }).limit(5),
      supabase.from('boats').select('*').order('created_at', { ascending: false }).limit(5)
    ]);

    if (regattasRes.data) setRegattas(regattasRes.data);
    if (boatsRes.data) setBoats(boatsRes.data);

    const boatsCount = await supabase.from('boats').select('id', { count: 'exact', head: true });
    const upcomingCount = await supabase.from('regattas').select('id', { count: 'exact', head: true }).eq('status', 'upcoming');
    const racesCount = await supabase.from('races').select('id', { count: 'exact', head: true }).eq('status', 'completed');

    setStats({
      totalBoats: boatsCount.count || 0,
      upcomingRegattas: upcomingCount.count || 0,
      completedRaces: racesCount.count || 0
    });

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-slate-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold text-slate-800 mb-2">ezScore Dashboard</h1>
        <p className="text-slate-600 text-lg">Multi-rating sailboat race scoring system for ORA EZ certificates</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-600 text-sm font-medium">Total Boats</p>
              <p className="text-3xl font-bold text-slate-800 mt-1">{stats.totalBoats}</p>
            </div>
            <Ship className="w-12 h-12 text-blue-500 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-600 text-sm font-medium">Upcoming Regattas</p>
              <p className="text-3xl font-bold text-slate-800 mt-1">{stats.upcomingRegattas}</p>
            </div>
            <Calendar className="w-12 h-12 text-green-500 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-600 text-sm font-medium">Completed Races</p>
              <p className="text-3xl font-bold text-slate-800 mt-1">{stats.completedRaces}</p>
            </div>
            <Trophy className="w-12 h-12 text-amber-500 opacity-20" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-800">Recent Regattas</h2>
            <Link to="/regattas" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
              View All →
            </Link>
          </div>

          {regattas.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No regattas created yet</p>
          ) : (
            <div className="space-y-3">
              {regattas.map(regatta => (
                <div key={regatta.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition">
                  <div>
                    <p className="font-medium text-slate-800">{regatta.name}</p>
                    <p className="text-sm text-slate-600">{new Date(regatta.start_date).toLocaleDateString()}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    regatta.status === 'upcoming' ? 'bg-green-100 text-green-700' :
                    regatta.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                    'bg-slate-100 text-slate-700'
                  }`}>
                    {regatta.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-800">Recently Added Boats</h2>
            <Link to="/boats" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
              View All →
            </Link>
          </div>

          {boats.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No boats added yet</p>
          ) : (
            <div className="space-y-3">
              {boats.map(boat => (
                <div key={boat.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition">
                  <div>
                    <p className="font-medium text-slate-800">{boat.class}</p>
                    <p className="text-sm text-slate-600">Sail #{boat.sail_number} - {formatOwnerName(boat.owner_name)}</p>
                  </div>
                  <Ship className="w-5 h-5 text-slate-400" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-lg p-8 text-white">
        <div className="flex items-center space-x-4">
          <TrendingUp className="w-16 h-16 opacity-80" />
          <div>
            <h3 className="text-2xl font-bold mb-2">Score All 14 Rating Systems Simultaneously</h3>
            <p className="text-blue-100 mb-4">
              ezScore calculates results for PCS Indexed Wind, Benchmark ratings, Standard 5 Winds, Legacy 4 Winds, PHRF systems, and more - all at once.
              Compare how different rating systems affect race outcomes and discover insights across all ORA EZ ratings.
            </p>
            <div className="flex space-x-4">
              <Link to="/boats" className="bg-white text-blue-600 px-6 py-2 rounded-lg font-medium hover:bg-blue-50 transition">
                Upload Certificate
              </Link>
              <Link to="/regattas" className="bg-blue-500 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-400 transition">
                Create Regatta
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
