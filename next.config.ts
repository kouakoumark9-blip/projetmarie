import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Les modules jsPDF / SheetJS / Supabase tournent côté serveur uniquement (routes API).
  serverExternalPackages: ["jspdf", "xlsx"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
