import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "Experience" was renamed "Folio" (2026-Dec-08): keep old links working.
  async redirects() {
    return [
      // The Planner lives inside each retreat now.
      { source: "/dashboard/folio/planner", destination: "/dashboard/retreats", permanent: true },
      { source: "/dashboard/experience/planner", destination: "/dashboard/retreats", permanent: true },
      { source: "/dashboard/experience", destination: "/dashboard/folio/desk", permanent: true },
      { source: "/dashboard/experience/:path*", destination: "/dashboard/folio/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
