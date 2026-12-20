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

// Build only from the public thumbnails. Originals and modal images stay untouched.
function treePreviews(): Plugin {
  return {
    name: 'tree-previews',
    apply: 'build',
    async buildStart() {
      const {default: sharp} = await import('sharp');
      const root = path.join(__dirname, 'public');
      const photos = JSON.parse(fs.readFileSync(path.join(root,'photos/photos.json'),'utf8'));
      const previews: Record<string,string> = {};
      for (const {thumbUrl} of photos) {
        if (!/^\/photos\/thumbs\/[\w-]+\.jpe?g$/i.test(thumbUrl)) continue;
        const source = path.join(root, thumbUrl);
        if (!fs.existsSync(source)) continue;
        const webp = await sharp(source).rotate()
          .resize(256,256,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
        previews[thumbUrl] = 'data:image/webp;base64,' + webp.toString('base64');
      }
      this.emitFile({type: 'asset',fileName:'photos/tree-previews.json',source:JSON.stringify(previews)});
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
          manualChunks(id) {
            if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
          },
        },
      },
    },
    plugins: [react(), copyMediaPipeWasmPlugin(), treePreviews()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
