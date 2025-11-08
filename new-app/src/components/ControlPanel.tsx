"use client";

import { useEffect, useMemo, useState } from "react";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";
import type { Provider, LatencyRange } from "@/types";
import { msToRange } from "@/lib/latency";

type Props = {
  onFilterChange?: (filters: {
    providers: Provider[];
    exchanges: string[];
    latencyRange: LatencyRange[];
    search: string;
    showRealtime: boolean;
    showHistorical: boolean;
    showRegions: boolean;
    timeRange: "1h" | "24h" | "7d" | "30d";
  }) => void;
};

export default function ControlPanel({ onFilterChange }: Props) {
  const [providers, setProviders] = useState<Provider[]>(["AWS", "GCP", "Azure"]);
  const [selectedExchanges, setSelectedExchanges] = useState<string[]>([]);
  const [latencyRange, setLatencyRange] = useState<LatencyRange[]>(["low", "medium", "high"]);
  const [search, setSearch] = useState("");
  const [showRealtime, setShowRealtime] = useState(true);
  const [showHistorical, setShowHistorical] = useState(true);
  const [showRegions, setShowRegions] = useState(true);
  const [timeRange, setTimeRange] = useState<"1h" | "24h" | "7d" | "30d">("1h");
  const [isExpanded, setIsExpanded] = useState(false);
  const [latencyStats, setLatencyStats] = useState<{
    low: number;
    medium: number;
    high: number;
    total: number;
  }>({ low: 0, medium: 0, high: 0, total: 0 });

  // Fetch real-time latency data to show statistics
  useEffect(() => {
    async function fetchLatencyStats() {
      try {
        const res = await fetch("/api/latency", { cache: "no-store" });
        const json = await res.json();
        if (json.samples && Array.isArray(json.samples)) {
          const samples = json.samples as Array<{ ms: number }>;
          const stats = {
            low: samples.filter(s => msToRange(s.ms) === "low").length,
            medium: samples.filter(s => msToRange(s.ms) === "medium").length,
            high: samples.filter(s => msToRange(s.ms) === "high").length,
            total: samples.length,
          };
          setLatencyStats(stats);
        }
      } catch (e) {
        // ignore
      }
    }
    
    fetchLatencyStats();
    const interval = setInterval(fetchLatencyStats, 6000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    onFilterChange?.({
      providers,
      exchanges: selectedExchanges,
      latencyRange,
      search,
      showRealtime,
      showHistorical,
      showRegions,
      timeRange,
    });
  }, [providers, selectedExchanges, latencyRange, search, showRealtime, showHistorical, showRegions, timeRange, onFilterChange]);

  const providerList: Provider[] = ["AWS", "GCP", "Azure"];
  const latencyRanges: { value: LatencyRange; label: string; color: string }[] = [
    { value: "low", label: "Low (<50ms)", color: "#22c55e" },
    { value: "medium", label: "Medium (50-120ms)", color: "#f59e0b" },
    { value: "high", label: "High (>120ms)", color: "#ef4444" },
  ];

  const toggleExchange = (exchangeId: string) => {
    setSelectedExchanges((prev) =>
      prev.includes(exchangeId) ? prev.filter((id) => id !== exchangeId) : [...prev, exchangeId]
    );
  };

  const toggleLatencyRange = (range: LatencyRange) => {
    setLatencyRange((prev) =>
      prev.includes(range) ? prev.filter((r) => r !== range) : [...prev, range]
    );
  };

  return (
    <div className="bg-gradient-to-r from-black/40 via-black/30 to-black/40 border-b border-white/20 backdrop-blur-sm">
      <div className="p-2 sm:p-3 flex gap-2 sm:gap-3 items-center flex-wrap">
        <div className="text-xs sm:text-sm font-semibold text-white/90">Filters:</div>
        
        {/* Cloud Provider Filter */}
        <div className="flex items-center gap-1 sm:gap-2 border-r border-white/10 pr-2 sm:pr-3">
          <span className="text-[10px] sm:text-xs text-white/60 hidden sm:inline">Providers:</span>
          {providerList.map((p) => (
            <label key={p} className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                className="accent-white w-3 h-3"
                checked={providers.includes(p)}
                onChange={(e) => {
                  setProviders((prev) => (e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)));
                }}
              />
              <span className="text-xs">{p}</span>
            </label>
          ))}
        </div>

        {/* Search */}
        <div className="flex-1 min-w-[120px] sm:min-w-[200px]">
          <input
            className="w-full rounded-lg bg-white/10 border border-white/20 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm outline-none focus:border-blue-400/50 focus:bg-white/15 focus:ring-2 focus:ring-blue-400/20 transition-all duration-200 text-white placeholder:text-white/50"
            placeholder="🔍 Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Visualization Toggles */}
        <div className="flex items-center gap-1 sm:gap-2 border-r border-white/10 pr-2 sm:pr-3">
          <span className="text-[10px] sm:text-xs text-white/60 hidden sm:inline">Layers:</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="accent-white w-3 h-3"
              checked={showRealtime}
              onChange={(e) => setShowRealtime(e.target.checked)}
            />
            <span className="text-xs">Realtime</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="accent-white w-3 h-3"
              checked={showHistorical}
              onChange={(e) => setShowHistorical(e.target.checked)}
            />
            <span className="text-xs">Historical</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="accent-white w-3 h-3"
              checked={showRegions}
              onChange={(e) => setShowRegions(e.target.checked)}
            />
            <span className="text-xs">Regions</span>
          </label>
        </div>


        {/* Expand/Collapse Button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs text-white/70 hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/10 border border-white/20 hover:border-white/30 transition-all duration-200 font-medium"
        >
          {isExpanded ? "▲ Less" : "▼ More"}
        </button>
      </div>

      {/* Expanded Filters */}
      {isExpanded && (
        <div className="p-4 border-t border-white/20 bg-gradient-to-b from-black/20 to-black/10 backdrop-blur-sm space-y-4">
          {/* Exchange Filter */}
          <div>
            <div className="text-xs font-medium mb-2 text-white/80">Filter by Exchange:</div>
            <div className="flex flex-wrap gap-2">
              {exchanges.map((ex) => (
                <label
                  key={ex.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all duration-200 font-medium ${
                    selectedExchanges.includes(ex.id)
                      ? "bg-gradient-to-r from-blue-500/30 to-purple-500/30 border border-blue-400/50 shadow-lg shadow-blue-500/20"
                      : "bg-white/5 border border-white/20 hover:bg-white/10 hover:border-white/30 hover:shadow-md"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="accent-white w-3 h-3"
                    checked={selectedExchanges.includes(ex.id)}
                    onChange={() => toggleExchange(ex.id)}
                  />
                  <span>{ex.name}</span>
                </label>
              ))}
              {selectedExchanges.length > 0 && (
                <button
                  onClick={() => setSelectedExchanges([])}
                  className="text-xs text-white/60 hover:text-white/80 px-2 py-1"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Latency Range Filter */}
          <div>
            <div className="text-xs font-medium mb-2 text-white/80 flex items-center justify-between">
              <span>Filter by Latency Range:</span>
              {latencyStats.total > 0 && (
                <span className="text-[10px] text-white/50">
                  Real-time: {latencyStats.low} low, {latencyStats.medium} med, {latencyStats.high} high
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {latencyRanges.map((range) => {
                const count = range.value === "low" ? latencyStats.low :
                             range.value === "medium" ? latencyStats.medium :
                             latencyStats.high;
                return (
                  <label
                    key={range.value}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all duration-200 font-medium border ${
                      latencyRange.includes(range.value)
                        ? "bg-gradient-to-r from-white/20 to-white/10 border-white/40 shadow-lg"
                        : "bg-white/5 border-white/20 hover:bg-white/10 hover:border-white/30 hover:shadow-md"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="accent-white w-3 h-3"
                      checked={latencyRange.includes(range.value)}
                      onChange={() => toggleLatencyRange(range.value)}
                    />
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ background: range.color }}
                    />
                    <span>{range.label}</span>
                    {count > 0 && (
                      <span className="text-[10px] text-white/50 ml-1">({count})</span>
                    )}
                  </label>
                );
              })}
              {latencyRange.length < 3 && (
                <button
                  onClick={() => setLatencyRange(["low", "medium", "high"])}
                  className="text-xs text-white/60 hover:text-white/80 px-2 py-1"
                >
                  Select All
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats Summary */}
      <div className="px-3 pb-2 text-xs text-white/60 border-t border-white/10 pt-2 flex items-center justify-between">
        <div>
          <span>Exchanges: {exchanges.length}</span>
          <span className="mx-2">•</span>
          <span>Regions: {cloudRegions.length}</span>
          {selectedExchanges.length > 0 && (
            <>
              <span className="mx-2">•</span>
              <span>Selected: {selectedExchanges.length}</span>
            </>
          )}
        </div>
        {latencyStats.total > 0 && (
          <div className="text-[10px] text-white/50">
            Active connections: <span className="text-white/70 font-medium">{latencyStats.total}</span>
          </div>
        )}
      </div>
    </div>
  );
}


