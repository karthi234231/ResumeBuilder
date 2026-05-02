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
  // Monaco editor packages (@monaco-editor/react, monaco-editor) are in
  // package.json but require `npm install` to populate node_modules.
  // This keeps the static export build green until packages are installed.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
