import { useState, useRef, useEffect } from 'react';
import { X, ChevronDown } from 'lucide-react';
import type { Boat } from '../lib/types';
import { formatOwnerName } from '../lib/formatters';

interface MultiSelectBoatDropdownProps {
  boats: Boat[];
  selectedBoatIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export default function MultiSelectBoatDropdown({
  boats,
  selectedBoatIds,
  onSelectionChange,
}: MultiSelectBoatDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedBoats = boats.filter(b => selectedBoatIds.includes(b.id));
  const filteredBoats = boats.filter(boat => {
    const searchLower = searchQuery.toLowerCase();
    return (
      boat.class.toLowerCase().includes(searchLower) ||
      boat.sail_number.toLowerCase().includes(searchLower) ||
      boat.owner_name?.toLowerCase().includes(searchLower)
    );
  });

  const handleBoatToggle = (boatId: string) => {
    if (selectedBoatIds.includes(boatId)) {
      onSelectionChange(selectedBoatIds.filter(id => id !== boatId));
    } else {
      onSelectionChange([...selectedBoatIds, boatId]);
    }
  };

  const handleRemoveBoat = (boatId: string) => {
    onSelectionChange(selectedBoatIds.filter(id => id !== boatId));
  };

  return (
    <div ref={dropdownRef} className="relative w-full">
      <div className="border border-slate-300 rounded-lg bg-white">
        <div className="flex flex-wrap gap-2 p-2">
          {selectedBoats.map(boat => (
            <div
              key={boat.id}
              className="flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-900 rounded-full text-sm"
            >
              <span>
                {boat.class} - Sail #{boat.sail_number}
              </span>
              <button
                onClick={() => handleRemoveBoat(boat.id)}
                className="text-blue-600 hover:text-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          <div className="flex-1 min-w-[200px] flex items-center">
            <input
              type="text"
              placeholder={selectedBoats.length === 0 ? 'Choose boats...' : 'Add more boats...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsOpen(true)}
              className="w-full px-2 py-1 outline-none text-sm"
            />
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="px-2 py-1 text-slate-500 hover:text-slate-700"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {filteredBoats.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">
              {boats.length === 0 ? 'No boats available' : 'No boats match your search'}
            </div>
          ) : (
            <div className="divide-y">
              {filteredBoats.map(boat => (
                <label
                  key={boat.id}
                  className="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-center gap-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selectedBoatIds.includes(boat.id)}
                    onChange={() => handleBoatToggle(boat.id)}
                    className="w-4 h-4 rounded"
                  />
                  <span className="font-medium">{boat.class}</span>
                  <span className="text-slate-600">Sail #{boat.sail_number}</span>
                  {boat.owner_name && (
                    <span className="text-slate-500">({formatOwnerName(boat.owner_name)})</span>
                  )}
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
