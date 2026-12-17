import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/journal/pdf": ["./content/issues/**/*"],
  },
};

export default nextConfig;
