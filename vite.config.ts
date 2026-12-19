import path from 'path';
import { defineConfig, Plugin } from 'vite';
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
  // Only explicitly provisioned, untracked local credentials may enable HTTPS.
  const localTLS = mode === 'local-https';
  if (localTLS && (!fs.existsSync('.certs/dev-key.pem') || !fs.existsSync('.certs/dev.pem'))) {
    throw new Error('请为本机单独生成 .certs/dev-key.pem 和 .certs/dev.pem，或使用 npm run dev。');
  }

  return {
    base: '/',
    server: {
      port: 3010,
      host: '127.0.0.1',
      cors: false,
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx}', '**/.git/**', '**/.certs/**', '**/.vercel/**', '**/.claude/**', '**/.npmrc'],
      },
      ...(localTLS
        ? {
            https: {
              key: fs.readFileSync('.certs/dev-key.pem'),
              cert: fs.readFileSync('.certs/dev.pem'),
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
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
