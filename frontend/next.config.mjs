/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_API_URL: "https://resumeforge-api-gzj0.onrender.com",
  },
};

export default nextConfig;
