// Optional Vite Config for bundling/dev while preserving zero-build `node server.js` execution
export default {
  root: '.',
  publicDir: false,
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist-web',
    emptyOutDir: true
  }
};
