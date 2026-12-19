import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';

// Automatically sync MediaPipe WASM runtime from node_modules into public/wasm
// so hand gesture recognition loads 100% from local same-origin without external CDNs
function copyMediaPipeWasmPlugin(): Plugin {
  const copyWasm = () => {
    const srcDir = path.resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/wasm');
    const destDir = path.resolve(__dirname, 'public/wasm');
    if (!fs.existsSync(srcDir)) return;
    fs.mkdirSync(destDir, { recursive: true });
    for (const file of fs.readdirSync(srcDir)) {
      const srcFile = path.join(srcDir, file);
      const destFile = path.join(destDir, file);
      if (!fs.existsSync(destFile) || fs.statSync(srcFile).size !== fs.statSync(destFile).size) {
        fs.copyFileSync(srcFile, destFile);
      }
    }
  };

  return {
    name: 'copy-mediapipe-wasm',
    buildStart() {
      copyWasm();
    },
    configureServer() {
      copyWasm();
    },
  };
}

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
    plugins: [react(), copyMediaPipeWasmPlugin()],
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
