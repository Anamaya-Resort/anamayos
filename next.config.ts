import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "Experience" was renamed "Folio" (2026-Dec-08): keep old links working.
  async redirects() {
    return [
      { source: "/dashboard/experience", destination: "/dashboard/folio/desk", permanent: true },
      { source: "/dashboard/experience/:path*", destination: "/dashboard/folio/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
