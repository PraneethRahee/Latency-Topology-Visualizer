"use client";

import { useMemo, useState, useEffect } from "react";
import LatencyChart from "./LatencyChart";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";

type Pair = {
  exchangeId: string;
  regionId: string;
};

type PairHistory = {
  [key: string]: Array<{ t: number; ms: number }>;
};

type HistoricalChartProps = {
  selectedPairs: Pair[];
  pairHistory: PairHistory;
  timeRange: "1h" | "24h" | "7d" | "30d";
  onTimeRangeChange?: (timeRange: "1h" | "24h" | "7d" | "30d") => void;
};

const colors = [
  "#60a5fa", // blue
  "#f97316", // orange
  "#8b5cf6", // violet
  "#22c55e", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#06b6d4", // cyan
  "#ec4899", // pink
];

export default function HistoricalChart({ selectedPairs, pairHistory, timeRange, onTimeRangeChange }: HistoricalChartProps) {
  // Local time range state (can be controlled from parent or local)
  const [localTimeRange, setLocalTimeRange] = useState<"1h" | "24h" | "7d" | "30d">(timeRange);
  
  // Sync with parent timeRange prop
  useEffect(() => {
    setLocalTimeRange(timeRange);
  }, [timeRange]);
  
  const handleTimeRangeChange = (newRange: "1h" | "24h" | "7d" | "30d") => {
    setLocalTimeRange(newRange);
    onTimeRangeChange?.(newRange);
    console.log(`[HistoricalChart] Time range changed to ${newRange}`);
  };
  
  // Force chart remount when timeRange changes or when series data changes
  const [chartKey, setChartKey] = useState(0);
  
  useEffect(() => {
    setChartKey(prev => prev + 1);
    console.log(`[HistoricalChart] Time range changed to ${localTimeRange}, forcing chart remount`);
  }, [localTimeRange]);
  
  // Memoize the cutoff calculation to ensure it updates when timeRange changes
  const cutoff = useMemo(() => {
    const newCutoff = getTimeRangeCutoff(localTimeRange);
    console.log(`[HistoricalChart] Time range changed to ${localTimeRange}, cutoff: ${new Date(newCutoff).toLocaleString()}`);
    return newCutoff;
  }, [localTimeRange]);
  
  // Memoize series calculation to ensure it updates when timeRange, selectedPairs, or pairHistory changes
  const validSeries = useMemo(() => {
    console.log(`\n========== [HistoricalChart] Time Range: ${localTimeRange} ==========`);
    console.log(`[HistoricalChart] Cutoff timestamp: ${new Date(cutoff).toLocaleString()} (${cutoff})`);
    console.log(`[HistoricalChart] Current time: ${new Date().toLocaleString()} (${Date.now()})`);
    console.log(`[HistoricalChart] Time window: ${((Date.now() - cutoff) / (60 * 60 * 1000)).toFixed(2)} hours`);
    
    const series = selectedPairs.map((pair, idx) => {
      const key = `${pair.exchangeId}-${pair.regionId}`;
      const exchange = exchanges.find((e) => e.id === pair.exchangeId);
      const region = cloudRegions.find((r) => r.id === pair.regionId);
      
      const allData = pairHistory[key] || [];
      
      // Show data range info
      if (allData.length > 0) {
        const oldest = new Date(Math.min(...allData.map(d => d.t)));
        const newest = new Date(Math.max(...allData.map(d => d.t)));
        console.log(`[HistoricalChart] ${key} (${exchange?.name} → ${region?.name}):`);
        console.log(`  - Total data points: ${allData.length}`);
        console.log(`  - Data range: ${oldest.toLocaleString()} to ${newest.toLocaleString()}`);
        console.log(`  - Oldest point age: ${((Date.now() - Math.min(...allData.map(d => d.t))) / (60 * 60 * 1000)).toFixed(2)} hours`);
      }
      
      const filteredData = allData
        .filter((d) => d.t >= cutoff)
        .sort((a, b) => a.t - b.t);
      
      if (filteredData.length > 0) {
        const minLatency = Math.min(...filteredData.map(d => d.ms));
        const maxLatency = Math.max(...filteredData.map(d => d.ms));
        const avgLatency = Math.round(filteredData.reduce((sum, d) => sum + d.ms, 0) / filteredData.length);
        const firstPoint = new Date(filteredData[0].t);
        const lastPoint = new Date(filteredData[filteredData.length - 1].t);
        
        console.log(`  - After filtering (${localTimeRange}): ${filteredData.length} points`);
        console.log(`  - Latency range: ${minLatency}ms - ${maxLatency}ms (avg: ${avgLatency}ms)`);
        console.log(`  - Time range: ${firstPoint.toLocaleTimeString()} to ${lastPoint.toLocaleTimeString()}`);
      } else {
        console.log(`  - After filtering (${localTimeRange}): 0 points (no data in time window)`);
      }
      
      const label = exchange && region
        ? `${exchange.name} → ${region.name}`
        : key;
      
      return {
        label,
        data: filteredData,
        color: colors[idx % colors.length],
      };
    });

    // Filter out series with no data
    const valid = series.filter(s => s.data.length > 0);
    const totalPointsCount = valid.reduce((sum, s) => sum + s.data.length, 0);
    console.log(`[HistoricalChart] Summary: ${valid.length} valid series with ${totalPointsCount} total data points`);
    console.log(`========== End Time Range: ${localTimeRange} ==========\n`);
    return valid;
  }, [selectedPairs, pairHistory, cutoff, localTimeRange]);
  
  // Calculate total points for display (after validSeries is defined)
  const totalPoints = useMemo(() => {
    return validSeries.reduce((sum, s) => sum + s.data.length, 0);
  }, [validSeries]);

  if (selectedPairs.length === 0) {
    return (
      <div className="p-3 bg-white/5 border border-white/10 rounded h-[400px] flex items-center justify-center">
        <div className="text-white/60 text-sm text-center">
          Select exchange-region pairs above to view historical latency trends
        </div>
      </div>
    );
  }

  if (validSeries.length === 0) {
    return (
      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/80 font-medium">
              Historical Latency Trends
            </span>
          </div>
        </div>
        <div className="p-3 bg-white/5 border border-white/10 rounded h-[400px] flex items-center justify-center">
          <div className="text-white/60 text-sm text-center">
            No historical data available for selected pairs. Data will appear as it is collected.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-sm text-white/80 font-medium">
            Historical Latency Trends
          </span>
        </div>
        <span className="text-xs text-white/60">
          {validSeries.length} {validSeries.length === 1 ? 'series' : 'series'} • Real-time data
        </span>
      </div>
      <LatencyChart 
        key={`historical-chart-${localTimeRange}-${chartKey}-${validSeries.length}-${totalPoints}`}
        data={[]} 
        series={validSeries} 
        title={`Historical Latency Trends (${localTimeRange === "1h" ? "1 hour" : localTimeRange === "24h" ? "24 hours" : localTimeRange === "7d" ? "7 days" : "30 days"})`}
        timeRange={localTimeRange}
      />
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

