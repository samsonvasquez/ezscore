import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { parsePDFCertificate } from '../lib/pdfParser';
import { formatOwnerName } from '../lib/formatters';
import { Upload, Ship, Search, AlertCircle, CheckCircle, Edit2, Trash2, ArrowLeft } from 'lucide-react';
import type { Boat } from '../lib/types';
import BoatDetailModal from '../components/BoatDetailModal';

interface UploadResult {
  fileName: string;
  status: 'success' | 'error' | 'processing';
  message: string;
}

export default function BoatsPage() {
  const navigate = useNavigate();
  const [boats, setBoats] = useState<Boat[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBoat, setSelectedBoat] = useState<Boat | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  useEffect(() => {
    loadBoats();
  }, []);

  async function loadBoats() {
    const { data, error } = await supabase
      .from('boats')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading boats:', error);
    } else {
      setBoats(data || []);
    }
    setLoading(false);
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadResults([]);

    const fileArray = Array.from(files);
    const results: UploadResult[] = fileArray.map(file => ({
      fileName: file.name,
      status: 'processing' as const,
      message: 'Processing...'
    }));

    setUploadResults(results);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];

      try {
        const { boatData } = await parsePDFCertificate(file);

        // Check if boat already exists by certificate number
        const { data: existingBoat } = await supabase
          .from('boats')
          .select('id, certificate_number')
          .eq('certificate_number', boatData.certificate_number)
          .maybeSingle();

        let error;
        let isUpdate = false;

        if (existingBoat) {
          // Update existing boat
          const updateResult = await supabase
            .from('boats')
            .update(boatData)
            .eq('id', existingBoat.id);
          error = updateResult.error;
          isUpdate = true;
        } else {
          // Insert new boat
          const insertResult = await supabase
            .from('boats')
            .insert([boatData]);
          error = insertResult.error;
        }

        if (error) {
          results[i] = {
            fileName: file.name,
            status: 'error',
            message: `Failed to save: ${error.message}`
          };
        } else {
          results[i] = {
            fileName: file.name,
            status: 'success',
            message: isUpdate ? 'Successfully updated existing boat' : 'Successfully uploaded and parsed'
          };
        }
      } catch (error: any) {
        results[i] = {
          fileName: file.name,
          status: 'error',
          message: `Parse failed: ${error.message}`
        };
      }

      setUploadResults([...results]);
    }

    setUploading(false);
    loadBoats();
    event.target.value = '';
  }

  async function handleDelete(boatId: string) {
    if (!confirm('Are you sure you want to delete this boat? This action cannot be undone.')) {
      return;
    }

    const { error } = await supabase
      .from('boats')
      .delete()
      .eq('id', boatId);

    if (error) {
      alert(`Failed to delete boat: ${error.message}`);
    } else {
      loadBoats();
    }
  }

  const filteredBoats = boats.filter(boat =>
    boat.class.toLowerCase().includes(searchTerm.toLowerCase()) ||
    boat.sail_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    boat.owner_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    boat.boat_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const isExpired = (expDate: string | null) => {
    if (!expDate) return false;
    return new Date(expDate) < new Date();
  };

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/')}
        className="flex items-center space-x-2 px-4 py-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </button>

      <div>
        <h1 className="text-3xl font-bold text-slate-800 mb-2">Boat Library</h1>
        <p className="text-slate-600">Upload and manage ORA EZ certificates</p>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">Upload Certificate</h2>

        <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-blue-400 transition">
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileUpload}
            disabled={uploading}
            className="hidden"
            id="pdf-upload"
            multiple
          />
          <label
            htmlFor="pdf-upload"
            className="cursor-pointer flex flex-col items-center space-y-4"
          >
            <Upload className={`w-16 h-16 ${uploading ? 'text-slate-400' : 'text-blue-500'}`} />
            <div>
              <p className="text-lg font-medium text-slate-700">
                {uploading ? 'Processing certificates...' : 'Click to upload PDF certificates'}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Select one or multiple ORA EZ certificates to upload
              </p>
            </div>
          </label>
        </div>

        {uploadResults.length > 0 && (
          <div className="mt-4 space-y-2">
            {uploadResults.map((result, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg flex items-center justify-between ${
                  result.status === 'success'
                    ? 'bg-green-50'
                    : result.status === 'error'
                    ? 'bg-red-50'
                    : 'bg-blue-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  {result.status === 'success' ? (
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                  ) : result.status === 'error' ? (
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  ) : (
                    <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <p
                      className={`font-medium text-sm ${
                        result.status === 'success'
                          ? 'text-green-800'
                          : result.status === 'error'
                          ? 'text-red-800'
                          : 'text-blue-800'
                      }`}
                    >
                      {result.fileName}
                    </p>
                    <p
                      className={`text-xs ${
                        result.status === 'success'
                          ? 'text-green-600'
                          : result.status === 'error'
                          ? 'text-red-600'
                          : 'text-blue-600'
                      }`}
                    >
                      {result.message}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-slate-800">
            Boats ({filteredBoats.length})
          </h2>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search boats..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {loading ? (
          <p className="text-center text-slate-600 py-8">Loading boats...</p>
        ) : filteredBoats.length === 0 ? (
          <p className="text-center text-slate-500 py-8">
            {searchTerm ? 'No boats found matching your search' : 'No boats uploaded yet'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Class</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Sail #</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Boat Name</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Owner</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Certificate</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Status</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredBoats.map(boat => (
                  <tr key={boat.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-800">{boat.class}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{boat.sail_number}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{boat.boat_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{formatOwnerName(boat.owner_name)}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{boat.certificate_number}</td>
                    <td className="px-4 py-3">
                      {isExpired(boat.exp_date) ? (
                        <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded">
                          Expired
                        </span>
                      ) : (
                        <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded">
                          Valid
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            setSelectedBoat(boat);
                            setShowEditModal(true);
                          }}
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(boat.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showEditModal && selectedBoat && (
        <BoatDetailModal
          boat={selectedBoat}
          onClose={() => setShowEditModal(false)}
        />
      )}
    </div>
  );
}
