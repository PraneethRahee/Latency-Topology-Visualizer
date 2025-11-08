import { CloudRegion } from "@/types";

export const cloudRegions: CloudRegion[] = [
  // AWS
  { id: "aws-iad", provider: "AWS", code: "us-east-1", name: "N. Virginia", lat: 38.9445, lng: -77.4558 },
  { id: "aws-fra", provider: "AWS", code: "eu-central-1", name: "Frankfurt", lat: 50.1109, lng: 8.6821 },
  { id: "aws-tyo", provider: "AWS", code: "ap-northeast-1", name: "Tokyo", lat: 35.6895, lng: 139.6917 },
  { id: "aws-sgp", provider: "AWS", code: "ap-southeast-1", name: "Singapore", lat: 1.3521, lng: 103.8198 },
  // GCP
  { id: "gcp-iowa", provider: "GCP", code: "us-central1", name: "Iowa", lat: 41.878, lng: -93.0977 },
  { id: "gcp-fra", provider: "GCP", code: "europe-west3", name: "Frankfurt", lat: 50.1109, lng: 8.6821 },
  { id: "gcp-tyo", provider: "GCP", code: "asia-northeast1", name: "Tokyo", lat: 35.6895, lng: 139.6917 },
  { id: "gcp-hkg", provider: "GCP", code: "asia-east2", name: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  // Azure
  { id: "az-ams", provider: "Azure", code: "westeurope", name: "Amsterdam", lat: 52.3676, lng: 4.9041 },
  { id: "az-fra", provider: "Azure", code: "germanywestcentral", name: "Frankfurt", lat: 50.1109, lng: 8.6821 },
  { id: "az-sgp", provider: "Azure", code: "southeastasia", name: "Singapore", lat: 1.3521, lng: 103.8198 },
  { id: "az-tyo", provider: "Azure", code: "japaneast", name: "Tokyo", lat: 35.6895, lng: 139.6917 }
];


