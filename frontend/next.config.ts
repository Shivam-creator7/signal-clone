import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_URL !== "same-origin") return [];
    const api = new URL(process.env.API_ORIGIN || "");
    if (api.protocol !== "https:" || api.origin !== process.env.API_ORIGIN) {
      throw new Error("API_ORIGIN must be an HTTPS origin without a trailing slash");
    }
    return [{ source: "/api/:path*", destination: api.origin + "/api/:path*" }];
  },
};
export default config;
