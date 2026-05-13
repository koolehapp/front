import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    // مسیر خروجی که قبلا تعیین کردیم
    outDir: 'D:/Programming_projects/quizlab/QuizLab/backend/assets',

    // تنظیمات Rollup برای کنترل نام فایل‌ها
    rollupOptions: {
      output: {
        // این قسمت خیلی مهمه:
        // برای فایل‌های اصلی (entry points) که معمولا index.js هستن
        entryFileNames: 'index.js',
        // برای چانک‌های دیگه (اگه داری)
        chunkFileNames: 'index.js', // یا می‌تونی یه اسم دیگه بذاری مثل chunk.js
        // برای فایل‌های CSS
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') { // اگه اسم فایل CSS اصلی‌ت style.css بود
            return 'index.css';
          }
          // برای بقیه فایل‌های asset (مثل تصاویر) می‌تونی یه الگوی دیگه بذاری
          return '[name].[hash].[ext]';
        },
        // این هم برای این اطمینان حاصل بشه که index.html در ریشه قرار می‌گیره
        // و فایل‌های دیگه هم درست نام‌گذاری میشن (اگرچه entryFileNames و assetFileNames خودشون این کار رو می‌کنند)
        manualChunks: {
          'index': ['./index.html'], // این خط شاید لازم نباشه ولی برای اطمینان اضافه شده
        }
      }
    },
    // اینو false کن که Vite خودکار فایل‌های CSS رو به صورت مجزا در نیاره
    // و همه چی توی index.js یا index.css (که تنظیم کردیم) بیاد
    cssCodeSplit: false,
  }
})

