import { X, Printer } from 'lucide-react';
import type { Boat } from '../lib/types';
import { formatOwnerName } from '../lib/formatters';

interface BoatDetailModalProps {
  boat: Boat;
  onClose: () => void;
}

export default function BoatDetailModal({ boat, onClose }: BoatDetailModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString();
  };

  const renderTable = (data: Record<string, any>, title: string, isSpinnaker: boolean) => {
    if (!data || Object.keys(data).length === 0) return null;

    const bgColor = isSpinnaker ? 'bg-blue-600' : 'bg-orange-600';
    const headerText = isSpinnaker ? 'Spinnaker' : 'Non-Spinnaker';

    return (
      <div className="mb-6">
        <div className={`${bgColor} text-white font-bold text-center py-2 rounded-t-lg`}>
          {headerText}
        </div>
        <div className="border border-slate-300 rounded-b-lg overflow-hidden">
          <h4 className="font-semibold text-slate-800 bg-slate-50 px-4 py-2 border-b">{title}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left px-3 py-2 font-semibold border-r">Course</th>
                  {Object.keys(Object.values(data)[0] || {}).map((key) => (
                    <th key={key} className="text-center px-2 py-2 font-semibold border-r last:border-r-0">
                      {key.replace('_kts', ' kts').replace('_', ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(data).map(([course, values]: [string, any], idx) => (
                  <tr key={course} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="px-3 py-2 font-medium border-r whitespace-nowrap">{course}</td>
                    {Object.values(values).map((value: any, vidx) => (
                      <td key={vidx} className="text-center px-2 py-2 border-r last:border-r-0">
                        {typeof value === 'number' ? value.toLocaleString(undefined, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2
                        }) : value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderWindsTable = (data: Record<string, any>, title: string, isSpinnaker: boolean) => {
    if (!data || !data.TOT || !data.TOD) return null;

    const bgColor = isSpinnaker ? 'bg-blue-600' : 'bg-orange-600';
    const headerText = isSpinnaker ? 'Spinnaker' : 'Non-Spinnaker';

    const courses = Object.keys(data.TOT);
    const winds = Object.keys(Object.values(data.TOT)[0] || {});

    return (
      <div className="mb-6">
        <div className={`${bgColor} text-white font-bold text-center py-2 rounded-t-lg`}>
          {headerText}
        </div>
        <div className="border border-slate-300 rounded-b-lg overflow-hidden">
          <h4 className="font-semibold text-slate-800 bg-slate-50 px-4 py-2 border-b">{title}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left px-3 py-2 font-semibold border-r" rowSpan={2}>Course</th>
                  <th className="text-center px-2 py-2 font-semibold border-r" colSpan={winds.length}>TOT</th>
                  <th className="text-center px-2 py-2 font-semibold" colSpan={winds.length}>TOD</th>
                </tr>
                <tr className="bg-slate-100">
                  {winds.map((wind) => (
                    <th key={`tot-${wind}`} className="text-center px-2 py-1 text-[10px] border-r">
                      {wind.replace('_', ' ')}
                    </th>
                  ))}
                  {winds.map((wind) => (
                    <th key={`tod-${wind}`} className="text-center px-2 py-1 text-[10px] border-r last:border-r-0">
                      {wind.replace('_', ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {courses.map((course, idx) => (
                  <tr key={course} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="px-3 py-2 font-medium border-r whitespace-nowrap">{course}</td>
                    {winds.map((wind) => (
                      <td key={`tot-${wind}`} className="text-center px-2 py-2 border-r">
                        {data.TOT[course][wind]?.toFixed(3)}
                      </td>
                    ))}
                    {winds.map((wind) => (
                      <td key={`tod-${wind}`} className="text-center px-2 py-2 border-r last:border-r-0">
                        {data.TOD[course][wind]?.toLocaleString(undefined, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1
                        })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSingleWindTable = (data: Record<string, any>, title: string, isSpinnaker: boolean) => {
    if (!data || !data.TOT || !data.TOD) return null;
    if (Object.keys(data.TOT).length === 0) return null;

    const bgColor = isSpinnaker ? 'bg-blue-600' : 'bg-orange-600';
    const headerText = isSpinnaker ? 'Spinnaker' : 'Non-Spinnaker';

    const courses = Object.keys(data.TOT);

    return (
      <div className="mb-6">
        <div className={`${bgColor} text-white font-bold text-center py-2 rounded-t-lg`}>
          {headerText}
        </div>
        <div className="border border-slate-300 rounded-b-lg overflow-hidden">
          <h4 className="font-semibold text-slate-800 bg-slate-50 px-4 py-2 border-b">{title}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="text-left px-3 py-2 font-semibold border-r">Course</th>
                  <th className="text-center px-3 py-2 font-semibold border-r">TOT</th>
                  <th className="text-center px-3 py-2 font-semibold">TOD</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course, idx) => (
                  <tr key={course} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="px-3 py-2 font-medium border-r whitespace-nowrap">{course}</td>
                    <td className="text-center px-3 py-2 border-r">
                      {typeof data.TOT[course] === 'number' ? data.TOT[course].toFixed(3) : 'N/A'}
                    </td>
                    <td className="text-center px-3 py-2">
                      {typeof data.TOD[course] === 'number' ? data.TOD[course].toFixed(1) : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderPHRFTable = (data: Record<string, any>, title: string, isSpinnaker: boolean) => {
    if (!data || Object.keys(data).length === 0) return null;

    const bgColor = isSpinnaker ? 'bg-blue-600' : 'bg-orange-600';
    const headerText = isSpinnaker ? 'Spinnaker' : 'Non-Spinnaker';

    return (
      <div className="mb-6">
        <div className={`${bgColor} text-white font-bold text-center py-2 rounded-t-lg`}>
          {headerText}
        </div>
        <div className="border border-slate-300 rounded-b-lg overflow-hidden">
          <h4 className="font-semibold text-slate-800 bg-slate-50 px-4 py-2 border-b">{title}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <tbody>
                {Object.entries(data).map(([course, value]: [string, any], idx) => (
                  <tr key={course} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="px-3 py-2 font-medium border-r w-1/3">{course}</td>
                    <td className="text-center px-2 py-2">
                      {typeof value === 'number' ? value.toFixed(1) : value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 print:bg-transparent print:relative print:p-0">
      <div className="bg-white rounded-lg shadow-xl max-w-7xl w-full max-h-[90vh] overflow-y-auto print:max-h-full print:shadow-none print:max-w-full">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-700 to-blue-800 text-white px-6 py-4 rounded-t-lg flex items-center justify-between print:static print:rounded-none">
          <div>
            <h2 className="text-2xl font-bold">{boat.valid_year} EZ Certificate - {boat.certificate_number}</h2>
            <p className="text-lg">{boat.boat_name} - {boat.sail_number}</p>
            <p className="text-blue-100">{boat.class}</p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={handlePrint}
              className="text-white hover:bg-blue-900 rounded-full p-2 transition"
              title="Print Certificate"
            >
              <Printer className="w-6 h-6" />
            </button>
            <button
              onClick={onClose}
              className="text-white hover:bg-blue-900 rounded-full p-2 transition"
              title="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* Benchmark Ratings - Prominent Display */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-blue-600 text-white rounded-lg p-4">
              <h3 className="text-lg font-bold mb-3 text-center">Spinnaker</h3>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="font-semibold">GPH:</p>
                  <p className="text-xl">{boat.gph_spin_tot} / {boat.gph_spin_tod}</p>
                </div>
                <div>
                  <p className="font-semibold">IR#:</p>
                  <p className="text-xl">{boat.ir_spin_tot} / {boat.ir_spin_tod}</p>
                </div>
                <div>
                  <p className="font-semibold">PHRF BM:</p>
                  <p className="text-xl">{boat.phrf_spin_bm}</p>
                </div>
              </div>
            </div>

            <div className="bg-orange-600 text-white rounded-lg p-4">
              <h3 className="text-lg font-bold mb-3 text-center">Non-Spin</h3>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="font-semibold">GPH:</p>
                  <p className="text-xl">{boat.gph_nonspin_tot} / {boat.gph_nonspin_tod}</p>
                </div>
                <div>
                  <p className="font-semibold">IR#:</p>
                  <p className="text-xl">{boat.ir_nonspin_tot} / {boat.ir_nonspin_tod}</p>
                </div>
                <div>
                  <p className="font-semibold">PHRF BM:</p>
                  <p className="text-xl">{boat.phrf_nonspin_bm}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Boat Information Grid */}
          <div className="grid grid-cols-3 gap-6 mb-6 text-sm">
            <div className="border border-slate-300 rounded-lg p-4">
              <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b">Basic Information</h3>
              <div className="space-y-1">
                <p><span className="font-semibold">Class:</span> {boat.class}</p>
                <p><span className="font-semibold">Configuration:</span> {boat.configuration || 'Sail'}</p>
                <p><span className="font-semibold">Sail Number:</span> {boat.sail_number}</p>
                <p><span className="font-semibold">Year Built:</span> {boat.year_built}</p>
                <p><span className="font-semibold">Builder:</span> {boat.builder}</p>
                <p><span className="font-semibold">Owner:</span> {formatOwnerName(boat.owner_name)}</p>
              </div>
            </div>

            <div className="border border-slate-300 rounded-lg p-4">
              <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b">Certificate Details</h3>
              <div className="space-y-1">
                <p><span className="font-semibold">Certificate #:</span> {boat.certificate_number}</p>
                <p><span className="font-semibold">Valid Year:</span> {boat.valid_year}</p>
                <p><span className="font-semibold">Issue Date:</span> {formatDate(boat.issue_date)}</p>
                <p><span className="font-semibold">Exp. Date:</span> {formatDate(boat.exp_date)}</p>
                <p><span className="font-semibold">Cert Group:</span> {boat.cert_group}</p>
              </div>
            </div>

            <div className="border border-slate-300 rounded-lg p-4">
              <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b">Dimensions</h3>
              <div className="space-y-1">
                <p><span className="font-semibold">LOA:</span> {boat.loa} ft</p>
                <p><span className="font-semibold">LWL:</span> {boat.lwl} ft</p>
                <p><span className="font-semibold">Rated Length:</span> {boat.rated_length} ft</p>
                <p><span className="font-semibold">Beam Max:</span> {boat.beam_max} ft</p>
                <p><span className="font-semibold">Draft:</span> {boat.draft} ft</p>
                {boat.draft_shoal && <p><span className="font-semibold">Draft Shoal:</span> {boat.draft_shoal} ft</p>}
              </div>
            </div>

            <div className="border border-slate-300 rounded-lg p-4">
              <h3 className="font-bold text-slate-800 mb-3 pb-2 border-b">Weight</h3>
              <div className="space-y-1">
                <p><span className="font-semibold">Disp Empty:</span> {boat.disp_empty} lbs</p>
                <p><span className="font-semibold">Disp Sailing:</span> {boat.disp_sailing} lbs</p>
                <p><span className="font-semibold">Crew:</span> {boat.crew_weight} lbs</p>
              </div>
            </div>
          </div>

          {/* Rating Tables */}
          <div className="space-y-6 mt-8">
            <h2 className="text-xl font-bold text-slate-800 mb-4">Complete Rating Data</h2>

            {/* PCS Ratings */}
            <div className="grid grid-cols-2 gap-4">
              {renderTable(boat.pcs_ratings_spin, 'PCS Ratings', true)}
              {renderTable(boat.pcs_ratings_nonspin, 'PCS Ratings', false)}
            </div>

            {/* Polar Allowances */}
            <div className="grid grid-cols-2 gap-4">
              {renderTable(boat.polar_allowances_spin, 'Polar Time Allowances', true)}
              {renderTable(boat.polar_allowances_nonspin, 'Polar Time Allowances', false)}
            </div>

            {/* Legacy 4 Winds */}
            <div className="grid grid-cols-2 gap-4">
              {renderWindsTable(boat.legacy_4winds_spin, 'Legacy 4 Winds', true)}
              {renderWindsTable(boat.legacy_4winds_nonspin, 'Legacy 4 Winds', false)}
            </div>

            {/* Standard 5 Winds */}
            <div className="grid grid-cols-2 gap-4">
              {renderWindsTable(boat.standard_5winds_spin, 'Standard 5 Winds', true)}
              {renderWindsTable(boat.standard_5winds_nonspin, 'Standard 5 Winds', false)}
            </div>

            {/* Standard Single Wind */}
            <div className="grid grid-cols-2 gap-4">
              {renderSingleWindTable(boat.standard_single_wind_spin, 'Standard Single Wind', true)}
              {renderSingleWindTable(boat.standard_single_wind_nonspin, 'Standard Single Wind', false)}
            </div>

            {/* PHRF 5 Winds */}
            <div className="grid grid-cols-2 gap-4">
              {renderTable(boat.phrf_5winds_spin, 'PHRF 5 Winds', true)}
              {renderTable(boat.phrf_5winds_nonspin, 'PHRF 5 Winds', false)}
            </div>

            {/* PHRF Single Wind */}
            <div className="grid grid-cols-2 gap-4">
              {renderPHRFTable(boat.phrf_single_wind_spin, 'PHRF Single Wind', true)}
              {renderPHRFTable(boat.phrf_single_wind_nonspin, 'PHRF Single Wind', false)}
            </div>
          </div>

          {/* Close Button */}
          <div className="mt-8 flex justify-end sticky bottom-0 bg-white pt-4 border-t">
            <button
              onClick={onClose}
              className="px-6 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
