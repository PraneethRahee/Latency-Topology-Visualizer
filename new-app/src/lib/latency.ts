import type { LatencyRange } from "@/types";

export function msToRange(ms: number): LatencyRange {
  if (ms < 50) return "low";
  if (ms < 120) return "medium";
  return "high";
}

export function rangeToColor(range: LatencyRange): number {
  switch (range) {
    case "low":
      return 0x22c55e; // green-500
    case "medium":
      return 0xf59e0b; // amber-500
    case "high":
    default:
      return 0xef4444; // red-500
  }
}


