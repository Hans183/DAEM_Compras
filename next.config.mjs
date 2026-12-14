/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactCompiler: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async headers() {
    // Los logos cambian muy poco: una semana en la caché del navegador
    return [{ source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] }];
  },
  async redirects() {
    return [
      {
        source: "/dashboard",
        destination: "/dashboard/default",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
