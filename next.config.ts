import type { NextConfig } from "next";
import { apiOrigin } from "./src/lib/server-config";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir: process.env.TITIPAN_UI_TEST === "1" ? ".next-test" : ".next",
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};
export default config;
