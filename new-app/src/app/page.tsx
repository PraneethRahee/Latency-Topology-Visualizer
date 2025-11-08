"use client";

import dynamic from "next/dynamic";
import ControlPanel from "@/components/ControlPanel";
import { useEffect, useState, useMemo, useCallback } from "react";
import Legend from "@/components/Legend";
import { Exchange, CloudRegion } from "@/types";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";

// Lazy load heavy components
const Globe = dynamic(() => import("@/components/Globe"), { 
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center bg-black">
      <div className="text-white/60 text-sm">Loading globe...</div>
    </div>
  )
});
const PerformanceMetrics = dynamic(() => import("@/components/PerformanceMetrics"), { 
  ssr: false,
  loading: () => <div className="w-48 h-32 bg-white/5 rounded animate-pulse" />
});

// Lazy load historical panel components only when needed
const HistoricalChart = dynamic(() => import("@/components/HistoricalChart"), { ssr: false });
const PairSelector = dynamic(() => import("@/components/PairSelector"), { ssr: false });
const PairStatistics = dynamic(() => import("@/components/PairStatistics"), { ssr: false });
const ExchangeDetails = dynamic(() => import("@/components/ExchangeDetails"), { ssr: false });
const RegionDetails = dynamic(() => import("@/components/RegionDetails"), { ssr: false });

type Pair = {
  exchangeId: string;
  regionId: string;
};

type PairHistory = {
  [key: string]: Array<{ t: number; ms: number }>; // key: "exchangeId-regionId"
};

export default function Page() {
  const [history, setHistory] = useState<Array<{ t: number; ms: number }>>([]);
  const [pairHistory, setPairHistory] = useState<PairHistory>({});
  const [selectedPairs, setSelectedPairs] = useState<Pair[]>([]);
  const [selectedExchange, setSelectedExchange] = useState<Exchange | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<CloudRegion | null>(null);
  const [showHistoricalPanel, setShowHistoricalPanel] = useState(false);
  const [dataSource, setDataSource] = useState<"real-time" | "hybrid" | "simulated" | "error">("simulated");
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now());
  const [measuredRegions, setMeasuredRegions] = useState<number>(0);
  const [filters, setFilters] = useState({
    providers: ["AWS", "GCP", "Azure"] as ("AWS" | "GCP" | "Azure")[],
    exchanges: [] as string[],
    latencyRange: ["low", "medium", "high"] as ("low" | "medium" | "high")[],
    search: "",
    showRealtime: true,
    showHistorical: true,
    showRegions: true,
    timeRange: "1h" as "1h" | "24h" | "7d" | "30d",
  });

  // Memoize time cutoff calculation
  const timeCutoff = useMemo(() => getTimeRangeCutoff(filters.timeRange), [filters.timeRange]);

  // Store raw unfiltered history (keep more data for longer ranges)
  const [rawPairHistory, setRawPairHistory] = useState<PairHistory>({});

  // Re-filter pairHistory when timeRange changes
  useEffect(() => {
    const cutoff = timeCutoff;
    setPairHistory((prev) => {
      const filtered: PairHistory = {};
      for (const [key, data] of Object.entries(rawPairHistory)) {
        filtered[key] = data.filter((d) => d.t >= cutoff);
      }
      console.log(`[Page] Re-filtered pairHistory: ${Object.keys(filtered).length} pairs, cutoff: ${new Date(cutoff).toLocaleString()}`);
      return filtered;
    });
  }, [timeCutoff, rawPairHistory]);

  // Collect latency data for all pairs
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let isMounted = true;
    let abortController: AbortController | null = null;
    
    async function tick() {
      if (!isMounted) return;
      
      // Cancel any pending request
      if (abortController) {
        abortController.abort();
      }
      abortController = new AbortController();
      
      try {
        const res = await fetch("/api/latency", { 
          cache: "no-store",
          signal: abortController.signal,
        });
        if (!isMounted) return;
        
        const json = await res.json();
        
        // Update data source and metadata
        if (json.source) {
          setDataSource(json.source as "real-time" | "hybrid" | "simulated" | "error");
        }
        if (json.measuredRegions !== undefined) {
          setMeasuredRegions(json.measuredRegions);
        }
        setLastUpdate(Date.now());
        
        // Update aggregate min history (for backward compatibility)
        if (json.samples && json.samples.length > 0) {
          const minMs = Math.min(...json.samples.map((s: any) => s.ms));
          setHistory((prev) => {
            const next = [...prev, { t: json.t, ms: minMs }];
            return next.slice(-500); // keep more points for longer ranges
          });
        }
        
        // Update raw per-pair history (keep all data, don't filter here)
        setRawPairHistory((prev) => {
          const updated = { ...prev };
          if (json.samples && Array.isArray(json.samples)) {
            for (const sample of json.samples as Array<{ fromId: string; toId: string; ms: number; t: number }>) {
              const key = `${sample.fromId}-${sample.toId}`;
              if (!updated[key]) {
                updated[key] = [];
              }
              updated[key].push({ t: sample.t, ms: sample.ms });
              // Keep last 50000 points per pair (enough for 30 days at 6s intervals: 30d * 24h * 60m * 10 samples/min = 43,200)
              updated[key] = updated[key].slice(-50000);
            }
          }
          return updated;
        });
      } catch (error) {
        // Silently handle errors (network issues, timeouts, etc.)
        if (error instanceof Error && error.name !== 'AbortError') {
          console.warn('Failed to fetch latency data:', error);
        }
      }
    }
    
    // Initial fetch
    tick();
    // Then poll every 6 seconds
    timer = setInterval(tick, 6000);
    
    return () => {
      isMounted = false;
      if (timer) clearInterval(timer);
      if (abortController) abortController.abort();
    };
  }, []);
  
  // Trigger immediate API refresh when time range changes
  useEffect(() => {
    console.log(`[Page] Time range changed to ${filters.timeRange}, triggering API refresh`);
    // Trigger a manual refresh by calling the API
    fetch("/api/latency", { 
      cache: "no-store",
    })
      .then(res => res.json())
      .then(json => {
        // Update raw per-pair history
        setRawPairHistory((prev) => {
          const updated = { ...prev };
          if (json.samples && Array.isArray(json.samples)) {
            for (const sample of json.samples as Array<{ fromId: string; toId: string; ms: number; t: number }>) {
              const key = `${sample.fromId}-${sample.toId}`;
              if (!updated[key]) {
                updated[key] = [];
              }
              updated[key].push({ t: sample.t, ms: sample.ms });
              updated[key] = updated[key].slice(-50000);
            }
          }
          return updated;
        });
      })
      .catch(err => console.warn('Failed to refresh latency data on time range change:', err));
  }, [filters.timeRange]);

  // Helper to get time cutoff based on range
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

  // Memoize handlers to prevent unnecessary re-renders
  const handleExchangeClick = useCallback((exchangeInfo: { id: string; name: string; provider: string; location: string }) => {
    const exchange = exchanges.find((e) => e.id === exchangeInfo.id);
    if (exchange) {
      setSelectedExchange(exchange);
      setSelectedRegion(null); // Close region modal if open
    }
  }, []);

  const handleRegionClick = useCallback((regionInfo: { id: string; name: string; code: string; provider: string }) => {
    const region = cloudRegions.find((r) => r.id === regionInfo.id);
    if (region) {
      setSelectedRegion(region);
      setSelectedExchange(null); // Close exchange modal if open
    }
  }, []);

  // Memoize filter change handler
  const handleFilterChange = useCallback((newFilters: typeof filters) => {
    setFilters(newFilters);
  }, []);

  // Handle ESC key to close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedExchange) setSelectedExchange(null);
        if (selectedRegion) setSelectedRegion(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedExchange, selectedRegion]);

  return (
    <main className="relative">
      {/* Fixed Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/95 via-black/90 to-black/80 backdrop-blur-xl border-b border-white/20 shadow-2xl">
        <div className="p-3 sm:p-4 flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-base sm:text-lg font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                  Latency Topology Visualizer
                </h1>
                <p className="text-xs sm:text-sm text-white/70 mt-0.5">3D Globe baseline — markers, arcs, and real-time latency</p>
              </div>
              {/* Real-time Data Status Indicator */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 backdrop-blur-sm">
                <div className={`w-2 h-2 rounded-full animate-pulse ${
                  dataSource === "real-time" ? "bg-green-400" :
                  dataSource === "hybrid" ? "bg-blue-400" :
                  dataSource === "error" ? "bg-red-400" :
                  "bg-yellow-400"
                }`} />
                <div className="text-xs text-white/80">
                  <span className="font-medium">
                    {dataSource === "real-time" ? "Real-time" :
                     dataSource === "hybrid" ? "Hybrid" :
                     dataSource === "error" ? "Error" :
                     "Simulated"}
                  </span>
                  {measuredRegions > 0 && (
                    <span className="text-white/60 ml-1">({measuredRegions} regions)</span>
                  )}
                </div>
                <div className="text-[10px] text-white/50">
                  {Math.floor((Date.now() - lastUpdate) / 1000)}s ago
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowHistoricalPanel(!showHistoricalPanel)}
            className={`px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-300 shadow-lg ${
              showHistoricalPanel
                ? "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-blue-500/50"
                : "bg-white/10 hover:bg-white/20 text-white border border-white/30 hover:border-white/50 backdrop-blur-sm hover:shadow-lg"
            }`}
          >
            {showHistoricalPanel ? "Hide" : "Show"} Historical Trends
          </button>
        </div>
        <ControlPanel onFilterChange={handleFilterChange} />
      </header>

      {/* Globe Section - Below Header */}
      <section className="fixed inset-x-0 bottom-0 flex items-center justify-center globe-section">
        <Globe 
          className="absolute inset-0" 
          filters={filters as any} 
          onExchangeClick={handleExchangeClick}
          onRegionClick={handleRegionClick}
        />
        <div className="absolute left-2 bottom-2 sm:left-4 sm:bottom-4 bg-gradient-to-br from-black/80 via-black/70 to-black/60 backdrop-blur-xl rounded-xl p-2 sm:p-3 border border-white/20 shadow-2xl max-w-[calc(100vw-1rem)] sm:max-w-none z-10">
          <Legend />
        </div>
        <div className="absolute right-2 bottom-2 sm:right-4 sm:bottom-4 max-w-[calc(100vw-1rem)] sm:max-w-sm z-10 overflow-hidden">
          <PerformanceMetrics />
        </div>
      </section>

      {/* Historical Panel - Overlay from bottom */}
      {showHistoricalPanel && (
        <section 
          className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black via-black/98 to-black/95 backdrop-blur-2xl border-t border-white/20 shadow-2xl max-h-[85vh] animate-slideUp"
        >
          <div className="p-2 sm:p-4 max-w-7xl mx-auto h-full overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
              <h2 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Historical Latency Trends
              </h2>
              <button
                onClick={() => setShowHistoricalPanel(false)}
                className="text-white/60 hover:text-white transition-all duration-200 p-2 rounded-lg hover:bg-white/10"
                aria-label="Close panel"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-2 sm:space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-4">
                <div className="lg:col-span-2">
                  <HistoricalChart
                    selectedPairs={selectedPairs}
                    pairHistory={rawPairHistory}
                    timeRange={filters.timeRange}
                    onTimeRangeChange={(newRange) => {
                      setFilters(prev => ({ ...prev, timeRange: newRange }));
                    }}
                  />
                </div>
                <div className="space-y-2 sm:space-y-4 flex flex-col min-h-0">
                  <div className="p-2 sm:p-3 bg-white/5 border border-white/10 rounded">
                    <PairSelector
                      selectedPairs={selectedPairs}
                      onPairsChange={setSelectedPairs}
                      filters={filters}
                    />
                  </div>
                  <div className="p-2 sm:p-3 bg-white/5 border border-white/10 rounded text-xs sm:text-sm max-h-[60vh] overflow-y-auto">
                    <div className="font-medium mb-2">Statistics</div>
                    <PairStatistics
                      selectedPairs={selectedPairs}
                      pairHistory={pairHistory}
                      timeRange={filters.timeRange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Modals */}
      {selectedExchange && (
        <ExchangeDetails exchange={selectedExchange} onClose={() => setSelectedExchange(null)} />
      )}
      {selectedRegion && (
        <RegionDetails region={selectedRegion} onClose={() => setSelectedRegion(null)} />
      )}
    </main>
  );
}


