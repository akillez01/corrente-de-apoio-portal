/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "optim.tildacdn.one",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
  async redirects() {
    // Endereços antigos do portal continuam funcionando após a reorganização do menu.
    const renamed = [
      ["daime-solidariedade", "o-que-e"],
      ["preciso-de-apoio", "preciso-de-ajuda"],
      ["campanhas", "doar"],
      ["voluntarios", "voluntariar"],
      ["projetos", "projetar"],
    ];
    return renamed.map(([from, to]) => ({
      source: `/:locale(pt|en)/${from}`,
      destination: `/:locale/${to}`,
      permanent: true,
    }));
  },
};

export default nextConfig;
