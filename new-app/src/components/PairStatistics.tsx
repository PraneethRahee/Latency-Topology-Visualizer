"use client";

import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";

type Pair = {
  exchangeId: string;
  regionId: string;
};

type PairHistory = {
  [key: string]: Array<{ t: number; ms: number }>;
};

type PairStatisticsProps = {
  selectedPairs: Pair[];
  pairHistory: PairHistory;
  timeRange: "1h" | "24h" | "7d" | "30d";
};

export default function PairStatistics({ selectedPairs, pairHistory, timeRange }: PairStatisticsProps) {
  const cutoff = getTimeRangeCutoff(timeRange);

  if (selectedPairs.length === 0) {
    return <div className="text-white/60 text-xs">No pairs selected</div>;
  }

  // Calculate stats for each selected pair
  const pairStats = selectedPairs.map((pair) => {
    const key = `${pair.exchangeId}-${pair.regionId}`;
    const exchange = exchanges.find((e) => e.id === pair.exchangeId);
    const region = cloudRegions.find((r) => r.id === pair.regionId);
    
    const data = (pairHistory[key] || [])
      .filter((d) => d.t >= cutoff)
      .map((d) => d.ms);
    
    if (data.length === 0) {
      return {
        pair,
        exchange,
        region,
        min: null,
        max: null,
        avg: null,
        count: 0,
      };
    }

    const min = Math.min(...data);
    const max = Math.max(...data);
    const avg = Math.round(data.reduce((a, b) => a + b, 0) / data.length);

    return {
      pair,
      exchange,
      region,
      min,
      max,
      avg,
      count: data.length,
    };
  });

  return (
    <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
      {pairStats.map((stat, idx) => {
        if (stat.count === 0) {
          return (
            <div key={`${stat.pair.exchangeId}-${stat.pair.regionId}`} className="text-xs text-white/60">
              {stat.exchange?.name} → {stat.region?.name}
              <div className="text-white/40 mt-1">No data for selected period</div>
            </div>
          );
        }

        return (
          <div key={`${stat.pair.exchangeId}-${stat.pair.regionId}`} className="border-b border-white/10 pb-2 last:border-0">
            <div className="font-medium text-xs mb-1.5">
              {stat.exchange?.name} → {stat.region?.name}
            </div>
            <div className="space-y-0.5 text-xs">
              <div className="flex justify-between">
                <span className="text-white/60">Min:</span>
                <span className="text-white">{stat.min} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Avg:</span>
                <span className="text-white">{stat.avg} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Max:</span>
                <span className="text-white">{stat.max} ms</span>
              </div>
              <div className="flex justify-between mt-1 pt-1 border-t border-white/5">
                <span className="text-white/40">Samples:</span>
                <span className="text-white/60">{stat.count}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function getTimeRangeCutoff(range: "1h" | "24h" | "7d" | "30d"): number {
  const now = Date.now();
  const msPerHour = 60 * 60 * 1000;
  switch (range) {
    case "1h":
      return now - 1 * msPerHour;
    case "24h":
      return now - 24 * msPerHour;
    case "7d":
      return now - 7 * 24 * msPerHour;
    case "30d":
      return now - 30 * 24 * msPerHour;
  }
}

