import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Vercel deploys as serverless — no need for standalone
  // Restrict server actions to same origin
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000'],
    },
  },
};

export default nextConfig;
