import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

const assetsDir = path.join(rootDir, 'backend/assets');
const templatesDir = path.join(rootDir, 'backend/templates');

if (!fs.existsSync(templatesDir)) {
  fs.mkdirSync(templatesDir, { recursive: true });
}

const indexSrc = path.join(assetsDir, 'index.html');
const indexDest = path.join(templatesDir, 'index.html');

if (fs.existsSync(indexSrc)) {
  // اگر قبلاً فایل در مقصد وجود دارد، پاکش کن تا خطا ندهد
  if (fs.existsSync(indexDest)) {
    fs.unlinkSync(indexDest);
  }
  fs.renameSync(indexSrc, indexDest);
  process.stdout.write('✅ index.html moved to backend/templates/\n');
} else {
  console.warn('⚠️ index.html not found in backend/assets');
}
