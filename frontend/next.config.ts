import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  async headers() {
    // scripts/check_deployment.py reads this header without signing in.
    const revision = process.env.VERCEL_GIT_COMMIT_SHA;
    if (!revision || !/^[0-9a-f]{40}$/.test(revision)) return [];
    return [
      {
        source: "/login",
        headers: [{ key: "X-Web-Revision", value: revision }],
      },
    ];
  },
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
