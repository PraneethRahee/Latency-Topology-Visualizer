# Latency Topology Visualizer

A real-time latency monitoring and visualization tool that displays network latency between cryptocurrency exchange servers and cloud regions.

## Features

- Real-time latency monitoring using Cloudflare API
- Interactive 3D globe visualization
- Historical latency trend charts
- Exchange and cloud region filtering
- Color-coded latency indicators (low, medium, high)

## Tech Stack

- Next.js
- React
- Three.js (for 3D globe)
- Chart.js (for historical trends)
- Tailwind CSS
- TypeScript

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Create a `.env.local` file in the `new-app` directory with your Cloudflare API token:
```
CLOUDFLARE_API_TOKEN=your_token_here
```

3. Run the development server:
```bash
cd new-app
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

- `new-app/src/app/` - Next.js app directory
- `new-app/src/components/` - React components
- `new-app/src/data/` - Data files (exchanges, cloud regions)
- `new-app/src/app/api/latency/` - API route for latency data

## License

MIT

