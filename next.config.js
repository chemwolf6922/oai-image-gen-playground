/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';
// For GitHub Pages project sites, the app is served from /<repo>/.
// Override via env at build time, e.g. BASE_PATH="/oai-image-gen-playground".
const basePath = process.env.BASE_PATH || '';

const nextConfig = {
  output: 'export',
  reactStrictMode: true,
  images: { unoptimized: true },
  basePath: isProd ? basePath : '',
  assetPrefix: isProd && basePath ? `${basePath}/` : undefined,
  trailingSlash: true,
};

module.exports = nextConfig;
