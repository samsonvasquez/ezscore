import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Anchor, Trophy, Ship, Calendar, BarChart3, Calculator } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import BoatsPage from './pages/BoatsPage';
import RegattasPage from './pages/RegattasPage';
import RacePage from './pages/RacePage';
import ResultsPage from './pages/ResultsPage';
import FormulasPage from './pages/FormulasPage';

function Navigation() {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="bg-slate-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-2">
            <Anchor className="w-8 h-8 text-blue-400" />
            <span className="text-2xl font-bold">ezScore</span>
            <span className="text-sm text-slate-400">By: RegattaCoach.com</span>
          </div>

          <div className="flex space-x-1">
            <Link
              to="/"
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
                isActive('/') ? 'bg-blue-600' : 'hover:bg-slate-700'
              }`}
            >
              <Trophy className="w-5 h-5" />
              <span>Dashboard</span>
            </Link>

            <Link
              to="/boats"
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
                isActive('/boats') ? 'bg-blue-600' : 'hover:bg-slate-700'
              }`}
            >
              <Ship className="w-5 h-5" />
              <span>Boats</span>
            </Link>

            <Link
              to="/regattas"
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
                isActive('/regattas') ? 'bg-blue-600' : 'hover:bg-slate-700'
              }`}
            >
              <Calendar className="w-5 h-5" />
              <span>Regattas</span>
            </Link>

            <Link
              to="/results"
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
                isActive('/results') ? 'bg-blue-600' : 'hover:bg-slate-700'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span>Results</span>
            </Link>

            <Link
              to="/formulas"
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
                isActive('/formulas') ? 'bg-blue-600' : 'hover:bg-slate-700'
              }`}
            >
              <Calculator className="w-5 h-5" />
              <span>Formulas</span>
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 py-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/boats" element={<BoatsPage />} />
            <Route path="/regattas" element={<RegattasPage />} />
            <Route path="/race/:raceId" element={<RacePage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/formulas" element={<FormulasPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
