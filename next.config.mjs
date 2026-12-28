export default {
  devIndicators: false,
  serverExternalPackages: ["postgres", "sharp"],
  experimental: { cpus: 2, serverActions: { bodySizeLimit: "7mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};
