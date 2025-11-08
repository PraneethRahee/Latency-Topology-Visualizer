"use client";

import { useEffect, useState } from "react";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";
import { msToRange } from "@/lib/latency";

type LatencySample = {
  fromId: string;
  toId: string;
  ms: number;
  t: number;
};

type PerformanceMetricsProps = {
  className?: string;
};

export default function PerformanceMetrics({ className }: PerformanceMetricsProps) {
  const [mounted, setMounted] = useState(false);
  const [dataSource, setDataSource] = useState<"real-time" | "hybrid" | "simulated" | "unknown">("unknown");
  const [metrics, setMetrics] = useState({
    totalConnections: 0,
    avgLatency: 0,
    minLatency: 0,
    maxLatency: 0,
    lowLatencyCount: 0,
    mediumLatencyCount: 0,
    highLatencyCount: 0,
    lastUpdate: 0,
    activeExchanges: exchanges.length,
    activeRegions: cloudRegions.length,
  });

  // Ensure component only renders after mount to avoid hydration issues
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    
    async function fetchMetrics() {
      try {
        const res = await fetch("/api/latency", { cache: "no-store" });
        const json = await res.json();
        const samples = json.samples as LatencySample[];
        
        if (samples.length === 0) return;
        
        // Update data source indicator
        if (json.source) {
          setDataSource(json.source as "real-time" | "hybrid" | "simulated");
        }
        
        const latencies = samples.map((s) => s.ms);
        const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
        const min = Math.min(...latencies);
        const max = Math.max(...latencies);
        
        const lowCount = samples.filter((s) => msToRange(s.ms) === "low").length;
        const mediumCount = samples.filter((s) => msToRange(s.ms) === "medium").length;
        const highCount = samples.filter((s) => msToRange(s.ms) === "high").length;
        
        setMetrics({
          totalConnections: samples.length,
          avgLatency: avg,
          minLatency: min,
          maxLatency: max,
          lowLatencyCount: lowCount,
          mediumLatencyCount: mediumCount,
          highLatencyCount: highCount,
          lastUpdate: json.t,
          activeExchanges: exchanges.length,
          activeRegions: cloudRegions.length,
        });
      } catch (e) {
        // ignore
      }
    }
    
    fetchMetrics();
    timer = setInterval(fetchMetrics, 6000);
    
    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  const getStatusColor = (latency: number) => {
    if (latency < 50) return "text-green-400";
    if (latency < 120) return "text-amber-400";
    return "text-red-400";
  };

  const getStatusBadge = (latency: number) => {
    if (latency < 50) return "bg-green-500/20 text-green-400 border-green-500/30";
    if (latency < 120) return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    return "bg-red-500/20 text-red-400 border-red-500/30";
  };

  // Format time consistently to avoid hydration issues
  const formatTime = (timestamp: number) => {
    if (!mounted || timestamp === 0) return "--:--:--";
    try {
      return new Date(timestamp).toLocaleTimeString();
    } catch {
      return "--:--:--";
    }
  };

  if (!mounted) {
    // Return a placeholder that matches the structure to avoid hydration mismatch
    return (
      <div className={`bg-white/5 border border-white/10 rounded-lg p-2 sm:p-4 w-full max-w-sm ${className || ""}`}>
        <div className="flex items-start justify-between mb-2 sm:mb-4 gap-2">
          <h3 className="text-xs sm:text-sm font-semibold text-white flex-shrink-0">Performance Metrics</h3>
          <div className="text-[10px] sm:text-xs text-white/60 whitespace-nowrap flex-shrink-0">--:--:--</div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:gap-3 mb-2 sm:mb-4">
          <div className="bg-white/5 rounded p-1.5 sm:p-2 border border-white/10">
            <div className="text-[10px] sm:text-xs text-white/60 mb-0.5 sm:mb-1">Total Connections</div>
            <div className="text-sm sm:text-lg font-semibold text-white">0</div>
          </div>
          <div className="bg-white/5 rounded p-1.5 sm:p-2 border border-white/10">
            <div className="text-[10px] sm:text-xs text-white/60 mb-0.5 sm:mb-1">Avg Latency</div>
            <div className="text-sm sm:text-lg font-semibold text-white/60">0 ms</div>
          </div>
          <div className="bg-white/5 rounded p-1.5 sm:p-2 border border-white/10">
            <div className="text-[10px] sm:text-xs text-white/60 mb-0.5 sm:mb-1">Min Latency</div>
            <div className="text-sm sm:text-lg font-semibold text-white/60">0 ms</div>
          </div>
          <div className="bg-white/5 rounded p-1.5 sm:p-2 border border-white/10">
            <div className="text-[10px] sm:text-xs text-white/60 mb-0.5 sm:mb-1">Max Latency</div>
            <div className="text-sm sm:text-lg font-semibold text-white/60">0 ms</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gradient-to-br from-black/90 via-black/80 to-black/70 backdrop-blur-xl border border-white/20 rounded-xl p-3 sm:p-4 w-full max-w-sm shadow-2xl ${className || ""}`}>
      <div className="flex items-start justify-between mb-3 sm:mb-4 gap-2">
        <h3 className="text-xs sm:text-sm font-bold text-white flex-shrink-0 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">Performance Metrics</h3>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="text-[10px] sm:text-xs text-white/60 whitespace-nowrap">
            {formatTime(metrics.lastUpdate)}
          </div>
          {(dataSource === "real-time" || dataSource === "hybrid") && (
            <div className={`text-[8px] sm:text-[9px] px-2 py-1 rounded-full border whitespace-nowrap shadow-lg animate-pulse ${
              dataSource === "real-time" 
                ? "text-green-400 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border-green-400/30 shadow-green-500/20"
                : "text-blue-400 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border-blue-400/30 shadow-blue-500/20"
            }`}>
              {dataSource === "real-time" ? "Real-time (Cloudflare)" : "Hybrid"}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-3 sm:mb-4">
        {/* Total Connections */}
        <div className="bg-gradient-to-br from-white/10 to-white/5 rounded-lg p-2 sm:p-2.5 border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="text-[10px] sm:text-xs text-white/70 mb-1 font-medium">Total Connections</div>
          <div className="text-base sm:text-xl font-bold text-white">{metrics.totalConnections}</div>
        </div>

        {/* Average Latency */}
        <div className="bg-gradient-to-br from-white/10 to-white/5 rounded-lg p-2 sm:p-2.5 border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="text-[10px] sm:text-xs text-white/70 mb-1 font-medium">Avg Latency</div>
          <div className={`text-base sm:text-xl font-bold ${getStatusColor(metrics.avgLatency)}`}>
            {metrics.avgLatency} ms
          </div>
        </div>

        {/* Min Latency */}
        <div className="bg-gradient-to-br from-white/10 to-white/5 rounded-lg p-2 sm:p-2.5 border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="text-[10px] sm:text-xs text-white/70 mb-1 font-medium">Min Latency</div>
          <div className="text-base sm:text-xl font-bold text-green-400">{metrics.minLatency} ms</div>
        </div>

        {/* Max Latency */}
        <div className="bg-gradient-to-br from-white/10 to-white/5 rounded-lg p-2 sm:p-2.5 border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="text-[10px] sm:text-xs text-white/70 mb-1 font-medium">Max Latency</div>
          <div className="text-base sm:text-xl font-bold text-red-400">{metrics.maxLatency} ms</div>
        </div>
      </div>

      {/* Latency Distribution */}
      <div className="mb-2 sm:mb-4 border-t border-white/10 pt-2 sm:pt-3">
        <div className="text-[10px] sm:text-xs font-medium text-white/80 mb-1.5 sm:mb-2">Latency Distribution</div>
        <div className="space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-500 flex-shrink-0" />
              <span className="text-[10px] sm:text-xs text-white/80 truncate">Low (&lt;50ms)</span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-white flex-shrink-0">{metrics.lowLatencyCount}</div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-500 flex-shrink-0" />
              <span className="text-[10px] sm:text-xs text-white/80 truncate">Medium (50-120ms)</span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-white flex-shrink-0">{metrics.mediumLatencyCount}</div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-500 flex-shrink-0" />
              <span className="text-[10px] sm:text-xs text-white/80 truncate">High (&gt;120ms)</span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-white flex-shrink-0">{metrics.highLatencyCount}</div>
          </div>
        </div>
      </div>

      {/* System Status */}
      <div className="border-t border-white/10 pt-2 sm:pt-3">
        <div className="text-[10px] sm:text-xs font-medium text-white/80 mb-1.5 sm:mb-2">System Status</div>
        <div className="space-y-1.5 sm:space-y-2 mb-2 sm:mb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs text-white/80">Active Exchanges</span>
            <span className="text-[10px] sm:text-xs font-medium text-white">{metrics.activeExchanges}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs text-white/80">Active Regions</span>
            <span className="text-[10px] sm:text-xs font-medium text-white">{metrics.activeRegions}</span>
          </div>
        </div>
        <div className="pt-2 sm:pt-3 border-t border-white/10">
          <div className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs border ${getStatusBadge(metrics.avgLatency)}`}>
            <span className="inline-block w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-current animate-pulse flex-shrink-0" />
            <span className="whitespace-nowrap">System Operational</span>
          </div>
        </div>
      </div>
    </div>
  );
}

