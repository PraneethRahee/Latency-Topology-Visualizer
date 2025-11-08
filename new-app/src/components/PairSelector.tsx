"use client";

import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";
import { Exchange, CloudRegion } from "@/types";

type Pair = {
  exchangeId: string;
  regionId: string;
};

type PairSelectorProps = {
  selectedPairs: Pair[];
  onPairsChange: (pairs: Pair[]) => void;
  filters?: {
    providers: ("AWS" | "GCP" | "Azure")[];
  };
};

export default function PairSelector({ selectedPairs, onPairsChange, filters }: PairSelectorProps) {
  // Get available pairs based on filters
  const availablePairs: Array<{ exchange: Exchange; region: CloudRegion }> = [];
  
  for (const ex of exchanges) {
    if (filters && !filters.providers.includes(ex.provider)) continue;
    
    // Find nearest region for this exchange (same provider)
    const regions = cloudRegions.filter((r) => r.provider === ex.provider);
    if (regions.length === 0) continue;
    
    // Find nearest region
    let best = regions[0];
    let bestKm = Number.POSITIVE_INFINITY;
    for (const r of regions) {
      const km = haversineKm(ex.lat, ex.lng, r.lat, r.lng);
      if (km < bestKm) {
        bestKm = km;
        best = r;
      }
    }
    
    availablePairs.push({ exchange: ex, region: best });
  }

  const togglePair = (exchangeId: string, regionId: string) => {
    const pairKey = `${exchangeId}-${regionId}`;
    const exists = selectedPairs.some(
      (p) => p.exchangeId === exchangeId && p.regionId === regionId
    );
    
    if (exists) {
      onPairsChange(selectedPairs.filter((p) => !(p.exchangeId === exchangeId && p.regionId === regionId)));
    } else {
      onPairsChange([...selectedPairs, { exchangeId, regionId }]);
    }
  };

  const isSelected = (exchangeId: string, regionId: string) => {
    return selectedPairs.some((p) => p.exchangeId === exchangeId && p.regionId === regionId);
  };

  if (availablePairs.length === 0) {
    return (
      <div className="text-sm text-white/60 p-2">No pairs available with current filters</div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-white/80 mb-2">Select Exchange-Region Pairs</div>
      <div className="max-h-48 overflow-y-auto space-y-1">
        {availablePairs.map(({ exchange, region }) => {
          const selected = isSelected(exchange.id, region.id);
          return (
            <label
              key={`${exchange.id}-${region.id}`}
              className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                selected ? "bg-white/10 border border-white/20" : "hover:bg-white/5"
              }`}
            >
              <input
                type="checkbox"
                checked={selected}
                onChange={() => togglePair(exchange.id, region.id)}
                className="accent-white"
              />
              <div className="flex-1 text-sm">
                <span className="font-medium">{exchange.name}</span>
                <span className="text-white/60"> ({exchange.location})</span>
                <span className="text-white/40"> → </span>
                <span className="font-medium">{region.name}</span>
                <span className="text-white/60"> ({region.code})</span>
              </div>
            </label>
          );
        })}
      </div>
      {selectedPairs.length > 0 && (
        <button
          onClick={() => onPairsChange([])}
          className="text-xs text-white/60 hover:text-white/80 mt-2"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

// Haversine distance in km
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

