export type Provider = "AWS" | "GCP" | "Azure";

export type Exchange = {
  id: string;
  name: string;
  provider: Provider;
  location: string;
  lat: number;
  lng: number;
};

export type CloudRegion = {
  id: string;
  provider: Provider;
  code: string;
  name: string;
  lat: number;
  lng: number;
};

export type LatencySample = {
  fromId: string;
  toId: string;
  ms: number;
  t: number;
};

export type LatencyRange = "low" | "medium" | "high";


