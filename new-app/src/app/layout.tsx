export const metadata = {
  title: 'Latency Topology Visualizer',
  description: '3D globe latency visualization',
};

import '@/app/globals.css';
import React from 'react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}


