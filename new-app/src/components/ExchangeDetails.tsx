"use client";

import { useEffect, useState } from "react";
import { Exchange } from "@/types";
import { cloudRegions } from "@/data/cloudRegions";
import { msToRange } from "@/lib/latency";

type ExchangeDetailsProps = {
  exchange: Exchange | null;
  onClose: () => void;
};

type LatencyData = {
  current: number | null;
  region: string | null;
  regionCode: string | null;
  distance: number | null;
  source: "real-time" | "hybrid" | "simulated" | "error";
  lastUpdate: number | null;
};

export default function ExchangeDetails({ exchange, onClose }: ExchangeDetailsProps) {
  const [latencyData, setLatencyData] = useState<LatencyData>({
    current: null,
    region: null,
    regionCode: null,
    distance: null,
    source: "simulated",
    lastUpdate: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!exchange) return;

    async function fetchLatencyData() {
      try {
        setLoading(true);
        const res = await fetch("/api/latency", { cache: "no-store" });
        const json = await res.json();
        
        // Find latency data for this exchange
        const sample = json.samples?.find((s: any) => s.fromId === exchange.id);
        
        if (sample) {
          const region = cloudRegions.find((r) => r.id === sample.toId);
          
          // Calculate distance
          const R = 6371; // km
          const dLat = ((region!.lat - exchange.lat) * Math.PI) / 180;
          const dLon = ((region!.lng - exchange.lng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos((exchange.lat * Math.PI) / 180) *
              Math.cos((region!.lat * Math.PI) / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distance = R * c;

          setLatencyData({
            current: sample.ms,
            region: region?.name || null,
            regionCode: region?.code || null,
            distance: Math.round(distance),
            source: json.source || "simulated",
            lastUpdate: json.t || Date.now(),
          });
        } else {
          setLatencyData((prev) => ({ ...prev, current: null }));
        }
      } catch (error) {
        setLatencyData((prev) => ({ ...prev, current: null, source: "error" }));
      } finally {
        setLoading(false);
      }
    }

    fetchLatencyData();
    const interval = setInterval(fetchLatencyData, 6000);
    return () => clearInterval(interval);
  }, [exchange]);

  if (!exchange) return null;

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

  const getLatencyColor = (ms: number | null) => {
    if (ms === null) return "text-white/60";
    const range = msToRange(ms);
    if (range === "low") return "text-green-400";
    if (range === "medium") return "text-amber-400";
    return "text-red-400";
  };

  const getLatencyBadge = (ms: number | null) => {
    if (ms === null) return "bg-white/10 text-white/60 border-white/20";
    const range = msToRange(ms);
    if (range === "low") return "bg-green-500/20 text-green-400 border-green-500/30";
    if (range === "medium") return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    return "bg-red-500/20 text-red-400 border-red-500/30";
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
            <h2 className="text-xl font-semibold text-white mb-1">{exchange.name}</h2>
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{ background: providerColors[exchange.provider] }}
              />
              <span className="text-sm text-white/80">{providerNames[exchange.provider]}</span>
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
            <span className="text-white/60 min-w-[100px]">Location:</span>
            <span className="text-white">{exchange.location}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Coordinates:</span>
            <span className="text-white">
              {exchange.lat >= 0 ? `${exchange.lat.toFixed(4)}°N` : `${Math.abs(exchange.lat).toFixed(4)}°S`}, {exchange.lng >= 0 ? `${exchange.lng.toFixed(4)}°E` : `${Math.abs(exchange.lng).toFixed(4)}°W`}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Provider:</span>
            <span className="text-white">{providerNames[exchange.provider]}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-white/60 min-w-[100px]">Exchange ID:</span>
            <span className="text-white font-mono text-xs">{exchange.id}</span>
          </div>
        </div>

        {/* Real-time Latency Information */}
        <div className="mt-6 pt-4 border-t border-white/10">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <span>Real-time Latency</span>
            {loading && (
              <span className="text-xs text-white/50 animate-pulse">Loading...</span>
            )}
            {!loading && latencyData.current !== null && (
              <span className={`text-xs px-2 py-0.5 rounded border ${getLatencyBadge(latencyData.current)}`}>
                {msToRange(latencyData.current).toUpperCase()}
              </span>
            )}
          </h3>
          
          {loading && latencyData.current === null ? (
            <div className="text-xs text-white/60">Fetching latency data...</div>
          ) : latencyData.current !== null ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                <span className="text-white/60">Current Latency:</span>
                <span className={`text-lg font-bold ${getLatencyColor(latencyData.current)}`}>
                  {latencyData.current}ms
                </span>
              </div>
              
              {latencyData.region && (
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-white/60 min-w-[100px]">Connected Region:</span>
                    <div className="flex-1">
                      <span className="text-white">{latencyData.region}</span>
                      {latencyData.regionCode && (
                        <span className="text-white/50 text-xs ml-2 font-mono">({latencyData.regionCode})</span>
                      )}
                    </div>
                  </div>
                  {latencyData.distance !== null && (
                    <div className="flex items-start gap-2">
                      <span className="text-white/60 min-w-[100px]">Distance:</span>
                      <span className="text-white">{latencyData.distance.toLocaleString()} km</span>
                    </div>
                  )}
                </div>
              )}
              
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
              No latency data available for this exchange. Data will appear once measurements are successful.
            </div>
          )}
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

