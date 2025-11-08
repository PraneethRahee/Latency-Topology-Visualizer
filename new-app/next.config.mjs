/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Optimize bundle size
  swcMinify: true,
  // Enable compression
  compress: true,
  // Optimize images (if using next/image)
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  // Optimize production builds
  productionBrowserSourceMaps: false,
  // Reduce bundle size by excluding unnecessary modules
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Optimize client bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

export default nextConfig;


