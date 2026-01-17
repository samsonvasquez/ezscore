import { useState } from 'react';
import { X, Upload, AlertCircle, CheckCircle, FileText } from 'lucide-react';
import { parseCSVRaceResults, type ParsedCSVRace, type ParsedClass } from '../lib/csvParser';
import { matchBoatsFromCSV, importRaceEntries, type BoatMatch } from '../lib/csvImporter';

interface CSVImportModalProps {
  raceId: string;
  onClose: () => void;
  onImportComplete: () => void;
}

export default function CSVImportModal({ raceId, onClose, onImportComplete }: CSVImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedCSVRace | null>(null);
  const [selectedClass, setSelectedClass] = useState<ParsedClass | null>(null);
  const [matches, setMatches] = useState<BoatMatch[]>([]);
  const [selectedBoats, setSelectedBoats] = useState<Set<number>>(new Set());
  const [distance, setDistance] = useState<number>(0);
  const [importing, setImporting] = useState(false);
  const [parseError, setParseError] = useState<string>('');

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setParseError('');
    setParsedData(null);
    setSelectedClass(null);
    setMatches([]);

    try {
      const text = await selectedFile.text();
      const parsed = parseCSVRaceResults(text);
      setParsedData(parsed);

      if (parsed.classes.length === 1) {
        await selectClass(parsed.classes[0]);
      }
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'Failed to parse CSV file');
    }
  }

  async function selectClass(classData: ParsedClass) {
    setSelectedClass(classData);
    const matchResults = await matchBoatsFromCSV(classData.entries);
    setMatches(matchResults);

    // Auto-select all matched boats
    const matchedIndices = new Set<number>();
    matchResults.forEach((match, idx) => {
      if (match.status === 'matched') {
        matchedIndices.add(idx);
      }
    });
    setSelectedBoats(matchedIndices);
  }

  function toggleBoatSelection(index: number) {
    const newSelection = new Set(selectedBoats);
    if (newSelection.has(index)) {
      newSelection.delete(index);
    } else {
      newSelection.add(index);
    }
    setSelectedBoats(newSelection);
  }

  function toggleSelectAll() {
    if (selectedBoats.size === matchedCount) {
      // Deselect all
      setSelectedBoats(new Set());
    } else {
      // Select all matched boats
      const allMatched = new Set<number>();
      matches.forEach((match, idx) => {
        if (match.status === 'matched') {
          allMatched.add(idx);
        }
      });
      setSelectedBoats(allMatched);
    }
  }

  async function handleImport() {
    if (!selectedClass || !parsedData) return;

    setImporting(true);
    try {
      // Filter matches to only include selected boats
      const selectedMatches = matches.filter((_, idx) => selectedBoats.has(idx));

      const result = await importRaceEntries(
        raceId,
        parsedData.raceDate,
        selectedClass,
        selectedMatches,
        true
      );

      if (result.success) {
        onImportComplete();
        onClose();
      } else {
        setParseError(result.errors.join(', '));
      }
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  }

  const matchedCount = matches.filter(m => m.status === 'matched').length;
  const notFoundCount = matches.filter(m => m.status === 'not_found').length;
  const selectedCount = selectedBoats.size;
  const allMatchedSelected = matchedCount > 0 && selectedCount === matchedCount;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h2 className="text-2xl font-bold text-slate-800">Import CSV Race Results</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!file && (
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-12 text-center">
              <Upload className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">
                Upload CSV File
              </h3>
              <p className="text-slate-500 mb-4">
                Select a CSV file containing race results
              </p>
              <label className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition">
                Choose File
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {parseError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-red-800 mb-1">Parse Error</h4>
                <p className="text-sm text-red-700">{parseError}</p>
              </div>
            </div>
          )}

          {file && parsedData && (
            <>
              <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                <div className="flex items-center space-x-2 text-slate-700">
                  <FileText className="w-5 h-5" />
                  <span className="font-medium">{file.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-600">Race Number:</span>
                    <span className="ml-2 font-medium text-slate-800">
                      {parsedData.raceNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600">Race Date:</span>
                    <span className="ml-2 font-medium text-slate-800">
                      {parsedData.raceDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600">Classes Found:</span>
                    <span className="ml-2 font-medium text-slate-800">
                      {parsedData.classes.length}
                    </span>
                  </div>
                </div>
              </div>

              {parsedData.classes.length > 1 && (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Select Class to Import
                  </label>
                  <select
                    value={selectedClass?.className || ''}
                    onChange={(e) => {
                      const cls = parsedData.classes.find(c => c.className === e.target.value);
                      if (cls) selectClass(cls);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="">Choose a class...</option>
                    {parsedData.classes.map(cls => (
                      <option key={cls.className} value={cls.className}>
                        Class {cls.className} - {cls.entries.length} boats - Start: {cls.startTime}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedClass && (
                <>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Course Distance (nautical miles)
                    </label>
                    <input
                      type="number"
                      value={distance}
                      onChange={(e) => setDistance(parseFloat(e.target.value) || 0)}
                      step="0.1"
                      min="0"
                      placeholder="Enter distance..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-semibold text-slate-800">
                      Preview - Class {selectedClass.className}
                    </h3>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4 text-sm">
                        <div className="flex items-center space-x-2 text-green-700">
                          <CheckCircle className="w-4 h-4" />
                          <span>{matchedCount} boats matched</span>
                        </div>
                        {notFoundCount > 0 && (
                          <div className="flex items-center space-x-2 text-amber-700">
                            <AlertCircle className="w-4 h-4" />
                            <span>{notFoundCount} boats not found</span>
                          </div>
                        )}
                      </div>
                      <div className="text-sm font-medium text-blue-700">
                        {selectedCount} of {matchedCount} selected
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-100 sticky top-0">
                            <tr>
                              <th className="py-2 px-3">
                                <input
                                  type="checkbox"
                                  checked={allMatchedSelected}
                                  onChange={toggleSelectAll}
                                  disabled={matchedCount === 0}
                                  className="w-4 h-4 text-blue-600 rounded cursor-pointer disabled:opacity-50"
                                />
                              </th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Status</th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Pos</th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Sail #</th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Boat Name</th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Finish</th>
                              <th className="text-left py-2 px-3 font-semibold text-slate-700">Elapsed</th>
                            </tr>
                          </thead>
                          <tbody>
                            {matches.map((match, idx) => (
                              <tr key={idx} className="border-t border-slate-100">
                                <td className="py-2 px-3">
                                  <input
                                    type="checkbox"
                                    checked={selectedBoats.has(idx)}
                                    onChange={() => toggleBoatSelection(idx)}
                                    disabled={match.status !== 'matched'}
                                    className="w-4 h-4 text-blue-600 rounded cursor-pointer disabled:opacity-30"
                                  />
                                </td>
                                <td className="py-2 px-3">
                                  {match.status === 'matched' && (
                                    <CheckCircle className="w-4 h-4 text-green-600" />
                                  )}
                                  {match.status === 'not_found' && (
                                    <AlertCircle className="w-4 h-4 text-amber-600" />
                                  )}
                                </td>
                                <td className="py-2 px-3 text-slate-700">{match.entry.position}</td>
                                <td className="py-2 px-3 text-slate-700">{match.entry.sailNumber}</td>
                                <td className="py-2 px-3 text-slate-700">{match.entry.boatName}</td>
                                <td className="py-2 px-3 font-mono text-slate-700">{match.entry.finishTime}</td>
                                <td className="py-2 px-3 font-mono text-slate-700">{match.entry.elapsedTime}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {notFoundCount > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <p className="text-sm text-amber-800">
                          {notFoundCount} boat{notFoundCount !== 1 ? 's' : ''} not found in database.
                          Only selected matched boats will be imported.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {selectedClass && (
          <div className="border-t border-slate-200 p-6 flex items-center justify-between bg-slate-50">
            <button
              onClick={onClose}
              disabled={importing}
              className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 disabled:opacity-50 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={importing || selectedCount === 0}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {importing ? 'Importing...' : `Import ${selectedCount} Selected Boat${selectedCount !== 1 ? 's' : ''}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
