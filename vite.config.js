import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    // مسیر نسبی نسبت به محل فایل vite.config.js
    outDir: '../backend/assets',

    rollupOptions: {
      output: {
        entryFileNames: 'index.js',
        chunkFileNames: 'index.js', // در صورت وجود چند chunk مشکل‌ساز است (توصیه به تغییر)
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') {
            return 'index.css';
          }
          if (assetInfo.name === 'lr.ttf') {
            return 'lr.ttf';
          }
          return '[name].[hash].[ext]';
        },
        // manualChunks رو حذف کنید یا اصلاح کنید (خط مربوط به index.html اشتباه است)
      }
    },
    cssCodeSplit: false,
  }
})