/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.rakuten.co.jp",
      },
      {
        protocol: "https",
        hostname: "**.rrecipe.com",
      },
    ],
  },
};

export default nextConfig;
