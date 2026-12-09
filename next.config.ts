import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "Experience" was renamed "Folio" (2026-Dec-08): keep old links working.
  async redirects() {
    return [
      // The Planner lives inside each retreat now.
      // Folio (ex-Experience) became Incidentals, 2026-Dec-08.
      ...["folio", "experience"].flatMap((old) => [
        { source: `/dashboard/${old}/planner`, destination: "/dashboard/retreats", permanent: true },
        { source: `/dashboard/${old}`, destination: "/dashboard/incidentals/salesapp", permanent: true },
        { source: `/dashboard/${old}/desk`, destination: "/dashboard/incidentals/salesapp", permanent: true },
        { source: `/dashboard/${old}/spa`, destination: "/dashboard/incidentals/spa-schedule", permanent: true },
        { source: `/dashboard/${old}/excursions`, destination: "/dashboard/incidentals/suppliers", permanent: true },
        { source: `/dashboard/${old}/gifts`, destination: "/dashboard/incidentals/giftshop", permanent: true },
      ]),
      { source: "/dashboard/incidentals", destination: "/dashboard/incidentals/salesapp", permanent: false },
    ];
  },
};

export default nextConfig;
