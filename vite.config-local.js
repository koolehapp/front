import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    outDir: '../backend/assets',
    rollupOptions: {
      output: {
        entryFileNames: 'index.js',
        chunkFileNames: '[name].[hash].js', // to avoid conflicts with other chunks
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') {
            return 'index.css';
          }
          if (assetInfo.name === 'lr.ttf') {
            return 'lr.ttf';
          }
          return '[name].[hash].[ext]';
        },
      }
    },
  }
})