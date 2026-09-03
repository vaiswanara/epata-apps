import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

function copyApiPlugin() {
  return {
    name: 'copy-api-plugin',
    closeBundle() {
      const srcDir = path.resolve(__dirname, 'api');
      const destDir = path.resolve(__dirname, 'dist', 'api');
      const srcDataDir = path.resolve(srcDir, 'data');
      const destDataDir = path.resolve(destDir, 'data');

      // 1. If live data exists in dist/api/data, sync it back to api/data so data is never lost
      if (fs.existsSync(destDataDir)) {
        if (!fs.existsSync(srcDataDir)) {
          fs.mkdirSync(srcDataDir, { recursive: true });
        }
        const files = fs.readdirSync(destDataDir);
        for (const file of files) {
          const destFile = path.resolve(destDataDir, file);
          const srcFile = path.resolve(srcDataDir, file);
          try {
            if (fs.statSync(destFile).isFile()) {
              fs.copyFileSync(destFile, srcFile);
            }
          } catch {}
        }
      }

      // 2. Copy PHP API scripts and assets into dist/api
      if (fs.existsSync(srcDir)) {
        fs.cpSync(srcDir, destDir, { recursive: true });
        console.log('✓ Successfully synchronized & bundled PHP API and data into dist/api');
      }
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    copyApiPlugin()
  ],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  },
  server: {
    port: 5173
  }
})
