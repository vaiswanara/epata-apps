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

      // Copy PHP API scripts into dist/api, strictly EXCLUDING the data directory
      if (fs.existsSync(srcDir)) {
        if (!fs.existsSync(destDir)) {
          fs.mkdirSync(destDir, { recursive: true });
        }
        const items = fs.readdirSync(srcDir);
        for (const item of items) {
          if (item.toLowerCase() === 'data') continue; // Skip raw data files
          const srcItem = path.resolve(srcDir, item);
          const destItem = path.resolve(destDir, item);
          fs.cpSync(srcItem, destItem, { recursive: true });
        }
      }

      // Ensure dist/api/data is never present in dist
      const destDataDir = path.resolve(destDir, 'data');
      if (fs.existsSync(destDataDir)) {
        fs.rmSync(destDataDir, { recursive: true, force: true });
      }

      console.log('✓ Successfully bundled PHP API into dist/api (data folder strictly excluded for security)');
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
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8099',
        changeOrigin: true
      }
    }
  }
})
