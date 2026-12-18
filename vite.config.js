import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Serves /mediapipe/wasm/* raw static JS/WASM assets in Vite dev server before
 * Vite's transform middleware rejects dynamic imports of files under /public.
 * Pattern from google-ai-edge/mediapipe-samples-web.
 */
function mediapipeWasmPlugin() {
  return {
    name: 'mediapipe-wasm-plugin',
    resolveId(id) {
      if (id.startsWith('/mediapipe/wasm/')) {
        return '\0' + id
      }
    },
    load(id) {
      if (id.startsWith('\0/mediapipe/wasm/')) {
        const fileName = id.replace('\0/mediapipe/wasm/', '').split('?')[0]
        const filePath = path.resolve(__dirname, 'public', 'mediapipe', 'wasm', fileName)
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          if (fileName.endsWith('.js') || fileName.endsWith('.mjs')) {
            return fs.readFileSync(filePath, 'utf8')
          }
        }
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next()
        const urlPath = req.url.split('?')[0]
        const match = urlPath.match(/^\/mediapipe\/wasm\/([^/]+)$/)
        if (!match) return next()
        const fileName = match[1]
        const filePath = path.resolve(__dirname, 'public', 'mediapipe', 'wasm', fileName)
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          return next()
        }
        if (fileName.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm')
        } else if (fileName.endsWith('.js') || fileName.endsWith('.mjs')) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        }
        res.setHeader('Access-Control-Allow-Origin', '*')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

/**
 * Converts Vite's emitted main CSS <link rel="stylesheet"> into a non-blocking
 * print-to-all stylesheet with a <noscript> fallback and stale-deploy reload
 * recovery. Avoids rel="preload" so Chrome never logs unused-preload warnings
 * across tabs or when a stale hashed asset 404s after a new deployment.
 */
function deferMainCssPlugin() {
  return {
    name: 'defer-main-css',
    enforce: 'post',
    transformIndexHtml(html) {
      return html.replace(
        /<link\s+rel="stylesheet"\s+(crossorigin\s+)?href="(\/assets\/[^"]+\.css)"\s*\/?>/gi,
        (_match, crossoriginAttr, href) => {
          const co = crossoriginAttr ? 'crossorigin ' : '';
          const onErr = `var t=Number(sessionStorage.getItem('chunk_reload_time')||0);if(Date.now()-t>5000){sessionStorage.setItem('chunk_reload_time',String(Date.now()));location.reload();}`;
          return `<link rel="stylesheet" ${co}href="${href}" media="print" onload="this.onload=null;this.media='all'" onerror="${onErr}"><noscript><link rel="stylesheet" ${co}href="${href}"></noscript>`;
        }
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), mediapipeWasmPlugin(), deferMainCssPlugin()],
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'zustand'],
    exclude: ['@mediapipe/tasks-vision'],
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@zeroedits': path.resolve(__dirname, './src/features/ZeroEdits'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
            if (id.includes('framer-motion') || id.includes('motion')) {
              return 'vendor-motion';
            }
            if (id.includes('lucide-react') || id.includes('@phosphor-icons')) {
              return 'vendor-icons';
            }
            if (id.includes('@ffmpeg') || id.includes('pdfjs-dist')) {
              return 'vendor-heavy-media';
            }
            if (id.includes('@google/genai') || id.includes('@google/generative-ai')) {
              return 'vendor-generative-ai';
            }
            if (id.includes('@dnd-kit')) {
              return 'vendor-dnd';
            }
            if (id.includes('reactflow')) {
              return 'vendor-canvas';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            // Keep feature-only dependencies out of the initial module preloads.
            return undefined;
          }
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    allowedHosts: true,
    watch: {
      ignored: [
        '**/*.zip',
        '**/.agents/**',
        '**/.agent/**',
        '**/workspace/**',
        '**/server/**',
        '**/output/**',
        '**/dist/**',
        '**/.git/**',
        '**/node_modules/**',
        '**/*.task',
        '**/*.tflite',
        '**/*.wasm',
        '**/public/mediapipe/**',
        '**/public/**/*.task'
      ]
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3002',
        changeOrigin: true,
        secure: false,
        timeout: 600000,
        proxyTimeout: 600000,
      },
      '/ws': {
        target: 'ws://127.0.0.1:3002',
        ws: true,
        changeOrigin: true,
      },
    },
  }
})
