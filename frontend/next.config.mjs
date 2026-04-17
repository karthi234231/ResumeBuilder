/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",       // Static export — works perfectly on Netlify
  trailingSlash: true,    // Netlify needs this for clean URLs
  images: {
    unoptimized: true,    // Required for static export
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
  },
};

export default nextConfig;
