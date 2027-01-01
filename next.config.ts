import type { NextConfig } from "next";
import { networkInterfaces, type NetworkInterfaceInfo } from "node:os";

const previewHost = process.env.PREVIEW_HOSTNAME ? [process.env.PREVIEW_HOSTNAME] : [];
const devPort = process.env.PORT ?? "3000";
const lanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((info): info is NetworkInterfaceInfo => Boolean(info && info.family === "IPv4" && !info.internal))
  .map((info) => info.address);

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["*.freebuff.site", "*.agent37.app", ...previewHost, ...lanHosts],
  experimental: {
    authInterrupts: true,
    serverActions: {
      allowedOrigins: [
        "*.freebuff.site",
        "*.agent37.app",
        "localhost:3000",
        "127.0.0.1:3000",
        ...previewHost,
        ...lanHosts.map((host) => `${host}:${devPort}`),
      ],
    },
  },
  // En-têtes de sécurité communs à toutes les réponses (H-L1). La CSP n'est
  // pas définie ici : elle demande un réglage dédié avec les scripts inline
  // d'hydratation de Next.js.
  async headers() {
    const communs = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      communs.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }
    return [{ source: "/:path*", headers: communs }];
  },
};

export default nextConfig;
