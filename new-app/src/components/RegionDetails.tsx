"use client";

import { useEffect, useState } from "react";
import { CloudRegion } from "@/types";
import { exchanges } from "@/data/exchanges";
import { msToRange } from "@/lib/latency";

type RegionDetailsProps = {
  region: CloudRegion | null;
  onClose: () => void;
};

type RegionLatencyData = {
  measuredLatency: number | null;
  connectedExchanges: Array<{
    exchangeId: string;
    exchangeName: string;
    location: string;
    latency: number;
  }>;
  source: "real-time" | "hybrid" | "simulated" | "error";
  lastUpdate: number | null;
};

export default function RegionDetails({ region, onClose }: RegionDetailsProps) {
  const [latencyData, setLatencyData] = useState<RegionLatencyData>({
    measuredLatency: null,
    connectedExchanges: [],
    source: "simulated",
    lastUpdate: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!region) return;

    async function fetchLatencyData() {
      try {
        setLoading(true);
        const res = await fetch("/api/latency", { cache: "no-store" });
        const json = await res.json();
        
        // Find all exchanges connected to this region
        const connected: RegionLatencyData["connectedExchanges"] = [];
        let measuredLatency: number | null = null;
        
        if (json.samples && Array.isArray(json.samples)) {
          for (const sample of json.samples) {
            if (sample.toId === region.id) {
              const exchange = exchanges.find((e) => e.id === sample.fromId);
              if (exchange) {
                connected.push({
                  exchangeId: exchange.id,
                  exchangeName: exchange.name,
                  location: exchange.location,
                  latency: sample.ms,
                });
                // Use the first measured latency as the region's measured latency
                if (measuredLatency === null) {
                  measuredLatency = sample.ms;
                }
              }
            }
          }
        }

        setLatencyData({
          measuredLatency,
          connectedExchanges: connected,
          source: json.source || "simulated",
          lastUpdate: json.t || Date.now(),
        });
      } catch (error) {
        setLatencyData((prev) => ({ ...prev, source: "error" }));
      } finally {
        setLoading(false);
      }
    }

    fetchLatencyData();
    const interval = setInterval(fetchLatencyData, 6000);
    return () => clearInterval(interval);
  }, [region]);

  if (!region) return null;

  const providerColors: Record<string, string> = {
    AWS: "#60a5fa",
    GCP: "#f97316",
    Azure: "#8b5cf6",
  };

  const providerNames: Record<string, string> = {
    AWS: "Amazon Web Services",
    GCP: "Google Cloud Platform",
    Azure: "Microsoft Azure",
  };

  // Count exchanges connected to this region (same provider)
  const allConnectedExchanges = exchanges.filter((ex) => ex.provider === region.provider);
  const serverCount = allConnectedExchanges.length;

  const getLatencyColor = (ms: number | null) => {
    if (ms === null) return "text-white/60";
    const range = msToRange(ms);
    if (range === "low") return "text-green-400";
    if (range === "medium") return "text-amber-400";
    return "text-red-400";
  };

  const getSourceColor = (source: string) => {
    if (source === "real-time") return "text-green-400";
    if (source === "hybrid") return "text-blue-400";
    if (source === "error") return "text-red-400";
    return "text-yellow-400";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-slate-900 border border-white/20 rounded-lg p-4 sm:p-6 max-w-md w-full mx-2 sm:mx-4 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-white mb-1">{region.name}</h2>
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{ background: providerColors[region.provider] }}
              />
              <span className="text-sm text-white/80">{providerNames[region.provider]}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white transition-colors text-xl leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Region Code:</span>
            <span className="text-white font-mono">{region.code}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Provider:</span>
            <span className="text-white">{providerNames[region.provider]}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Coordinates:</span>
            <span className="text-white">
              {region.lat >= 0 ? `${region.lat.toFixed(4)}°N` : `${Math.abs(region.lat).toFixed(4)}°S`}, {region.lng >= 0 ? `${region.lng.toFixed(4)}°E` : `${Math.abs(region.lng).toFixed(4)}°W`}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Server Count:</span>
            <span className="text-white">{serverCount} exchange{serverCount !== 1 ? "s" : ""}</span>
          </div>
          {/* Real-time Latency Information */}
          <div className="mt-6 pt-4 border-t border-white/10">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <span>Real-time Latency</span>
              {loading && (
                <span className="text-xs text-white/50 animate-pulse">Loading...</span>
              )}
            </h3>
            
            {loading && latencyData.measuredLatency === null ? (
              <div className="text-xs text-white/60">Fetching latency data...</div>
            ) : latencyData.measuredLatency !== null ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                  <span className="text-white/60">Measured Latency:</span>
                  <span className={`text-lg font-bold ${getLatencyColor(latencyData.measuredLatency)}`}>
                    {latencyData.measuredLatency}ms
                  </span>
                </div>
                
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-white/60 text-xs">Data Source:</span>
                  <span className={`text-xs font-medium ${getSourceColor(latencyData.source)}`}>
                    {latencyData.source === "real-time" ? "🟢 Real-time" :
                     latencyData.source === "hybrid" ? "🔵 Hybrid" :
                     latencyData.source === "error" ? "🔴 Error" :
                     "🟡 Simulated"}
                  </span>
                </div>
                
                {latencyData.lastUpdate && (
                  <div className="text-xs text-white/50">
                    Last updated: {new Date(latencyData.lastUpdate).toLocaleTimeString()}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-white/60 p-3 bg-white/5 rounded-lg border border-white/10">
                No latency measurements available for this region yet.
              </div>
            )}
          </div>

          {/* Connected Exchanges with Real-time Data */}
          {allConnectedExchanges.length > 0 && (
            <div className="mt-4 pt-3 border-t border-white/10">
              <div className="text-white/60 mb-2 flex items-center justify-between">
                <span>Connected Exchanges ({latencyData.connectedExchanges.length} active):</span>
                {latencyData.connectedExchanges.length > 0 && (
                  <span className="text-xs text-white/50">
                    {latencyData.connectedExchanges.length} / {allConnectedExchanges.length} with data
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {latencyData.connectedExchanges.length > 0 ? (
                  latencyData.connectedExchanges.map((conn) => (
                    <div key={conn.exchangeId} className="flex items-center justify-between p-2 bg-white/5 rounded border border-white/10">
                      <div>
                        <span className="text-white text-xs font-medium">{conn.exchangeName}</span>
                        <span className="text-white/50 text-xs ml-2">({conn.location})</span>
                      </div>
                      <span className={`text-xs font-bold ${getLatencyColor(conn.latency)}`}>
                        {conn.latency}ms
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-white/60 text-xs">
                    {allConnectedExchanges.map((ex) => (
                      <div key={ex.id} className="py-1">
                        • {ex.name} ({ex.location}) - No data yet
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Region ID:</span>
            <span className="text-white font-mono text-xs">{region.id}</span>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-white/10">
          <p className="text-xs text-white/60">
            Click outside this panel or press ESC to close
          </p>
        </div>
      </div>
    </div>
  );
}

