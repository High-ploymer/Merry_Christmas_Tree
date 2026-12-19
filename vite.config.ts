import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const hasHttpsCerts =
    fs.existsSync('./localhost+1-key.pem') && fs.existsSync('./localhost+1.pem');

  return {
    base: '/',
    server: {
      port: 3010,
      host: '0.0.0.0',
      ...(hasHttpsCerts
        ? {
            https: {
              key: fs.readFileSync('./localhost+1-key.pem'),
              cert: fs.readFileSync('./localhost+1.pem'),
            },
          }
        : {}),
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom'],
            'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
            'postprocessing-vendor': ['@react-three/postprocessing', 'postprocessing'],
          },
        },
      },
    },
    plugins: [react()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
