/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone', // imagem Docker enxuta (server.js standalone), usado pelo Dockerfile em produção
  images: {
    // Fotos de produto/documentos servidos pela API (adapter local -> S3 na Fase 2).
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '3001', pathname: '/uploads/**' },
    ],
  },
};

module.exports = nextConfig;
