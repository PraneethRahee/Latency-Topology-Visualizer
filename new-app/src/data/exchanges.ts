import { Exchange } from "@/types";

export const exchanges: Exchange[] = [
  // Original exchanges
  { id: "binance-tyo", name: "Binance", provider: "AWS", location: "Tokyo", lat: 35.6762, lng: 139.6503 },
  { id: "okx-hkg", name: "OKX", provider: "GCP", location: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  { id: "bybit-sgp", name: "Bybit", provider: "Azure", location: "Singapore", lat: 1.3521, lng: 103.8198 },
  { id: "deribit-ams", name: "Deribit", provider: "AWS", location: "Amsterdam", lat: 52.3676, lng: 4.9041 },
  { id: "kraken-fra", name: "Kraken", provider: "GCP", location: "Frankfurt", lat: 50.1109, lng: 8.6821 },
  { id: "coinbase-iad", name: "Coinbase", provider: "AWS", location: "N. Virginia", lat: 38.9445, lng: -77.4558 },
  
  // Additional exchanges - US East Coast
  { id: "bitfinex-nyc", name: "Bitfinex", provider: "GCP", location: "New York", lat: 40.7128, lng: -74.0060 },
  { id: "gemini-nyc", name: "Gemini", provider: "AWS", location: "New York", lat: 40.7589, lng: -73.9851 },
  
  // Additional exchanges - Asia Pacific
  { id: "kucoin-sgp", name: "KuCoin", provider: "Azure", location: "Singapore", lat: 1.2903, lng: 103.8519 },
  { id: "huobi-sgp", name: "Huobi", provider: "GCP", location: "Singapore", lat: 1.2966, lng: 103.7764 },
  { id: "gateio-sgp", name: "Gate.io", provider: "AWS", location: "Singapore", lat: 1.3521, lng: 103.8198 },
  { id: "mexc-sgp", name: "MEXC", provider: "Azure", location: "Singapore", lat: 1.2801, lng: 103.8509 },
  { id: "bitget-sgp", name: "Bitget", provider: "GCP", location: "Singapore", lat: 1.2897, lng: 103.8501 },
  
  // Additional exchanges - Europe
  { id: "bitstamp-lux", name: "Bitstamp", provider: "AWS", location: "Luxembourg", lat: 49.6116, lng: 6.1319 },
  { id: "bitpanda-vie", name: "Bitpanda", provider: "Azure", location: "Vienna", lat: 48.2082, lng: 16.3738 },
  { id: "cexio-lon", name: "CEX.IO", provider: "GCP", location: "London", lat: 51.5074, lng: -0.1278 },
  
  // Additional exchanges - Other regions
  { id: "crypto-com-sgp", name: "Crypto.com", provider: "AWS", location: "Singapore", lat: 1.3521, lng: 103.8198 },
  { id: "ftx-bah", name: "FTX", provider: "GCP", location: "Bahamas", lat: 25.0343, lng: -77.3963 },
];


