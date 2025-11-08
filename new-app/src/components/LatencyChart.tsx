"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

type SeriesPoint = { t: number; ms: number };

type Series = {
  label: string;
  data: SeriesPoint[];
  color: string;
};

type Props = {
  data: SeriesPoint[];
  series?: Series[];
  title?: string;
  fullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  timeRange?: string;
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

export default function LatencyChart({ data, series, title, fullscreen: externalFullscreen, onFullscreenChange, timeRange }: Props) {
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(0);
  const fullscreen = externalFullscreen !== undefined ? externalFullscreen : internalFullscreen;
  const setFullscreen = externalFullscreen !== undefined 
    ? (onFullscreenChange || (() => {}))
    : setInternalFullscreen;

  // Force update when timeRange changes
  useEffect(() => {
    if (timeRange) {
      setForceUpdate(prev => prev + 1);
      console.log(`[LatencyChart] TimeRange changed to ${timeRange}, forcing update`);
    }
  }, [timeRange]);

  const toggleFullscreen = () => {
    const newState = !fullscreen;
    setFullscreen(newState);
    if (newState) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  };

  // Memoize datasets to ensure chart updates when data changes
  const datasets = useMemo(() => {
    console.log(`[LatencyChart] Recalculating datasets - series: ${series?.length || 0}, data: ${data.length}`);
    if (series && series.length > 0) {
      const result = series.map((s, idx) => ({
        label: s.label,
        data: s.data.map((d) => ({ x: d.t, y: d.ms })),
        borderColor: s.color || colors[idx % colors.length],
        backgroundColor: s.color ? `${s.color}40` : `${colors[idx % colors.length]}40`,
        tension: 0.25,
        pointRadius: fullscreen ? 3 : 2,
        pointHoverRadius: fullscreen ? 6 : 4,
      }));
      console.log(`[LatencyChart] Created ${result.length} datasets with total ${result.reduce((sum, d) => sum + d.data.length, 0)} points`);
      return result;
    } else {
      return [
        {
          label: title ?? "Latency (ms)",
          data: data.map((d) => ({ x: d.t, y: d.ms })),
          borderColor: "#60a5fa",
          backgroundColor: "rgba(96,165,250,0.3)",
          tension: 0.25,
          pointRadius: fullscreen ? 3 : 2,
          pointHoverRadius: fullscreen ? 6 : 4,
        },
      ];
    }
  }, [series, data, title, fullscreen]);

  // Create a new data object each time to ensure Chart.js detects changes
  const ds = useMemo(() => {
    // Create a completely new object structure to force Chart.js update
    const newData = {
      datasets: datasets.map(d => ({
        ...d,
        data: d.data.map(point => ({ x: point.x, y: point.y })), // Deep copy data points with explicit properties
      })),
    };
    console.log(`[LatencyChart] Created new data object with ${newData.datasets.length} datasets, total points: ${newData.datasets.reduce((sum, d) => sum + d.data.length, 0)}`);
    return newData;
  }, [datasets]);
  
  // Create a data hash for the key
  const dataHash = useMemo(() => {
    return datasets.reduce((hash, d) => {
      return hash + d.data.length + (d.data[0]?.x || 0) + (d.data[d.data.length - 1]?.x || 0);
    }, 0);
  }, [datasets]);

  // Memoize options to ensure chart updates when data changes
  const opts = useMemo(() => {
    // Calculate min/max for Y axis based on current data
    let yMin = 0;
    let yMax = 100;
    
    if (series && series.length > 0) {
      const allValues = series.flatMap(s => s.data.map(d => d.ms));
      if (allValues.length > 0) {
        const minVal = Math.min(...allValues);
        const maxVal = Math.max(...allValues);
        const padding = Math.max(10, (maxVal - minVal) * 0.1);
        yMin = Math.max(0, minVal - padding);
        yMax = maxVal + padding;
      }
    } else if (data.length > 0) {
      const allValues = data.map(d => d.ms);
      const minVal = Math.min(...allValues);
      const maxVal = Math.max(...allValues);
      const padding = Math.max(10, (maxVal - minVal) * 0.1);
      yMin = Math.max(0, minVal - padding);
      yMax = maxVal + padding;
    }

    // Calculate min/max for X axis based on current data
    let xMin: number | undefined = undefined;
    let xMax: number | undefined = undefined;
    
    if (series && series.length > 0) {
      const allTimestamps = series.flatMap(s => s.data.map(d => d.t));
      if (allTimestamps.length > 0) {
        xMin = Math.min(...allTimestamps);
        xMax = Math.max(...allTimestamps);
        // Add small padding to X axis
        const timeRange = xMax - xMin;
        if (timeRange > 0) {
          xMin = xMin - timeRange * 0.02;
          xMax = xMax + timeRange * 0.02;
        }
      }
    } else if (data.length > 0) {
      const allTimestamps = data.map(d => d.t);
      xMin = Math.min(...allTimestamps);
      xMax = Math.max(...allTimestamps);
      // Add small padding to X axis
      const timeRange = xMax - xMin;
      if (timeRange > 0) {
        xMin = xMin - timeRange * 0.02;
        xMax = xMax + timeRange * 0.02;
      }
    }

    console.log('\n========== [LatencyChart] Chart Configuration ==========');
    console.log(`[LatencyChart] Time Range: ${timeRange || 'N/A'}`);
    if (xMin !== undefined && xMax !== undefined) {
      console.log(`[LatencyChart] X-Axis (Time):`);
      console.log(`  - Min: ${new Date(xMin).toLocaleString()} (${xMin})`);
      console.log(`  - Max: ${new Date(xMax).toLocaleString()} (${xMax})`);
      console.log(`  - Range: ${((xMax - xMin) / (60 * 60 * 1000)).toFixed(2)} hours`);
    } else {
      console.log(`[LatencyChart] X-Axis: undefined (no data)`);
    }
    console.log(`[LatencyChart] Y-Axis (Latency):`);
    console.log(`  - Min: ${yMin}ms`);
    console.log(`  - Max: ${yMax}ms`);
    console.log(`  - Range: ${yMax - yMin}ms`);
    if (series && series.length > 0) {
      console.log(`[LatencyChart] Series count: ${series.length}`);
      series.forEach((s, idx) => {
        console.log(`  - Series ${idx + 1}: ${s.label} (${s.data.length} points)`);
        if (s.data.length > 0) {
          const values = s.data.map(d => d.ms);
          console.log(`    Latency: ${Math.min(...values)}ms - ${Math.max(...values)}ms (avg: ${Math.round(values.reduce((a, b) => a + b, 0) / values.length)}ms)`);
        }
      });
    }
    console.log(`========== End Chart Configuration ==========\n`);

    // Create a new options object each time to ensure Chart.js detects changes
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 0, // Disable animation for instant updates
      },
      plugins: {
        legend: {
          display: series && series.length > 0,
          position: "top" as const,
          labels: {
            color: "#9ca3af",
            usePointStyle: true,
            padding: 15,
          },
        },
        tooltip: {
          mode: "index" as const,
          intersect: false,
          callbacks: {
            title: (items: any[]) => {
              if (items.length === 0) return "";
              const timestamp = items[0].parsed.x;
              return new Date(timestamp).toLocaleString();
            },
          },
        },
      },
      scales: {
        x: {
          type: "linear" as const,
          min: xMin,
          max: xMax,
          ticks: {
            color: "#9ca3af",
            maxTicksLimit: 10,
            callback: function(value: any) {
              // Format timestamp as time
              const date = new Date(value);
              return date.toLocaleTimeString();
            },
          },
          grid: { color: "rgba(255,255,255,0.05)" },
        },
        y: {
          min: yMin,
          max: yMax,
          ticks: { 
            color: "#9ca3af",
            stepSize: Math.ceil((yMax - yMin) / 10),
          },
          grid: { color: "rgba(255,255,255,0.05)" },
          title: {
            display: true,
            text: "Latency (ms)",
            color: "#9ca3af",
          },
        },
      },
    };
    
    return options;
  }, [series, data, fullscreen, timeRange]);

  const chartContainer = (
    <div className={`${fullscreen ? 'fixed inset-0 z-[100] bg-black' : 'relative'} p-3 bg-white/5 border border-white/10 rounded ${fullscreen ? 'h-full' : 'h-[400px]'}`}>
      {fullscreen && (
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          <div className="text-white/80 text-sm font-medium">
            {title || "Historical Latency Trends"}
          </div>
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/30 transition-all duration-200 text-white"
            aria-label="Exit fullscreen"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      {!fullscreen && (
        <button
          onClick={toggleFullscreen}
          className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/30 transition-all duration-200 text-white/70 hover:text-white"
          aria-label="Enter fullscreen"
          title="Fullscreen"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        </button>
      )}
      <div className={fullscreen ? 'h-[calc(100%-80px)] mt-16' : 'h-full'}>
        <Line 
          key={`chart-${timeRange || 'default'}-${forceUpdate}-${dataHash}-${opts.scales.x.min || 0}-${opts.scales.x.max || 0}-${opts.scales.y.min}-${opts.scales.y.max}`}
          data={ds} 
          options={opts}
          updateMode="resize"
          redraw={true}
        />
      </div>
    </div>
  );

  return chartContainer;
}


