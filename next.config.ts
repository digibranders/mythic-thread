import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Cashfree's return address for orders placed before the move to Next.js
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [{ source: '/order.html', destination: '/order' }],
      fallback: [],
    };
  },
};

export default nextConfig;
