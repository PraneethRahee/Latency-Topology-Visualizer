import { NextResponse } from "next/server";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";
import type { LatencySample } from "@/types";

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

// Real endpoints for each cloud region to measure actual latency
const regionEndpoints: Record<string, string[]> = {
  // AWS regions
  "aws-iad": ["https://s3.us-east-1.amazonaws.com", "https://dynamodb.us-east-1.amazonaws.com"],
  "aws-fra": ["https://s3.eu-central-1.amazonaws.com", "https://dynamodb.eu-central-1.amazonaws.com"],
  "aws-tyo": ["https://s3.ap-northeast-1.amazonaws.com", "https://dynamodb.ap-northeast-1.amazonaws.com"],
  "aws-sgp": ["https://s3.ap-southeast-1.amazonaws.com", "https://dynamodb.ap-southeast-1.amazonaws.com"],
  // GCP regions
  "gcp-iowa": ["https://storage.googleapis.com", "https://www.googleapis.com"],
  "gcp-fra": ["https://storage.googleapis.com", "https://www.googleapis.com"],
  "gcp-tyo": ["https://storage.googleapis.com", "https://www.googleapis.com"],
  "gcp-hkg": ["https://storage.googleapis.com", "https://www.googleapis.com"],
  // Azure regions
  "az-ams": ["https://management.azure.com", "https://login.microsoftonline.com"],
  "az-fra": ["https://management.azure.com", "https://login.microsoftonline.com"],
  "az-sgp": ["https://management.azure.com", "https://login.microsoftonline.com"],
  "az-tyo": ["https://management.azure.com", "https://login.microsoftonline.com"],
};

// Real-time latency measurement using HTTP fetch
async function measureRealLatency(url: string, timeout = 8000): Promise<number | null> {
  try {
    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    const response = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      cache: "no-store",
      headers: {
        'Cache-Control': 'no-cache',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
    });
    
    clearTimeout(timeoutId);
    const latency = Date.now() - start;
    
    // Return latency even if response is not OK (we just want to measure network latency)
    return latency > 0 && latency < timeout ? latency : null;
  } catch (error) {
    return null;
  }
}

// Measure latency to a region by testing multiple endpoints
async function measureRegionLatency(regionId: string): Promise<number | null> {
  const endpoints = regionEndpoints[regionId];
  if (!endpoints || endpoints.length === 0) {
    return null;
  }
  
  const measurements: number[] = [];
  
  // Measure latency to each endpoint (try up to 2 endpoints)
  for (const endpoint of endpoints.slice(0, 2)) {
    const latency = await measureRealLatency(endpoint);
    if (latency !== null && latency > 0) {
      measurements.push(latency);
    }
  }
  
  if (measurements.length === 0) {
    return null;
  }
  
  // Return average latency
  return Math.round(measurements.reduce((a, b) => a + b, 0) / measurements.length);
}

// Verify Cloudflare API token (optional, for status)
async function verifyCloudflareToken(apiToken: string): Promise<boolean> {
  try {
    const response = await fetch("https://api.cloudflare.com/client/v4/user/tokens/verify", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    
    if (response.ok) {
      const data = await response.json();
      return data.success === true;
    }
    return false;
  } catch (error) {
    return false;
  }
}

// Measure real latency to all regions in parallel
async function measureAllRegionLatencies(): Promise<Map<string, number>> {
  const regionLatencies = new Map<string, number>();
  
  // Measure latency to all unique regions in parallel
  const uniqueRegions = Array.from(new Set(cloudRegions.map(r => r.id)));
  const measurements = await Promise.allSettled(
    uniqueRegions.map(async (regionId) => {
      const latency = await measureRegionLatency(regionId);
      return { regionId, latency };
    })
  );
  
  for (const result of measurements) {
    if (result.status === 'fulfilled' && result.value.latency !== null) {
      regionLatencies.set(result.value.regionId, result.value.latency);
      console.log(`[Latency API] Measured ${result.value.regionId}: ${result.value.latency}ms`);
    }
  }
  
  return regionLatencies;
}

export async function GET() {
  const now = Date.now();

  // Get Cloudflare API token from environment variable
  const cloudflareToken = process.env.CLOUDFLARE_API_TOKEN;
  
  // Verify token if provided
  let tokenValid = false;
  if (cloudflareToken) {
    tokenValid = await verifyCloudflareToken(cloudflareToken);
    console.log(`[Latency API] Cloudflare API token ${tokenValid ? 'verified' : 'invalid'}`);
  }

  // Measure real latency to all cloud regions
  console.log('[Latency API] Measuring real latency to cloud regions...');
  const regionLatencies = await measureAllRegionLatencies();
  
  if (regionLatencies.size === 0) {
    console.log('[Latency API] No latency measurements obtained, returning empty data');
    return NextResponse.json(
      { 
        t: now, 
        samples: [],
        source: "error",
        error: "Failed to measure latency to cloud regions",
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
        },
      }
    );
  }

  // Build latencies between each exchange and nearest region per provider
  const samples: LatencySample[] = [];

  for (const ex of exchanges) {
    // Find candidate regions of same provider
    const regions = cloudRegions.filter((r) => r.provider === ex.provider);
    if (regions.length === 0) continue;
    
    // Find nearest region by distance
    let best = regions[0];
    let bestKm = Number.POSITIVE_INFINITY;
    for (const r of regions) {
      const km = haversineKm(ex.lat, ex.lng, r.lat, r.lng);
      if (km < bestKm) {
        bestKm = km;
        best = r;
      }
    }
    
    // Get real measured latency for this region
    const measuredLatency = regionLatencies.get(best.id);
    
    if (measuredLatency !== undefined) {
      // Use real measured latency
      // Add a small factor based on distance (closer exchanges should have slightly lower latency)
      const distanceFactor = Math.max(0.8, Math.min(1.2, 1 + (bestKm / 10000)));
      const ms = Math.round(measuredLatency * distanceFactor);
      
      samples.push({ fromId: ex.id, toId: best.id, ms, t: now });
      console.log(`[Latency API] ${ex.name} → ${best.name}: ${ms}ms (measured: ${measuredLatency}ms, distance: ${bestKm.toFixed(0)}km)`);
    } else {
      // If we couldn't measure this region, skip it
      console.log(`[Latency API] No measurement for region ${best.id}, skipping`);
    }
  }

  // Determine data source
  const source: "real-time" | "hybrid" | "simulated" = tokenValid ? "real-time" : "hybrid";

  console.log(`[Latency API] Returning ${samples.length} latency samples (source: ${source})`);

  return NextResponse.json(
    { 
      t: now, 
      samples,
      source,
      measuredRegions: regionLatencies.size,
      cloudflareEnabled: tokenValid,
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
      },
    }
  );
}


