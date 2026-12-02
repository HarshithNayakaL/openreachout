import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
export default defineConfig({
  plugins:[react(),tailwind(),{name:'rust-entry',closeBundle(){const out=resolve(import.meta.dirname,'../web/client/index.html');if(!existsSync(out))return;writeFileSync(resolve(import.meta.dirname,'../web/index.html'),readFileSync(resolve(import.meta.dirname,'../web/client/index.html')));}}],
  resolve:{alias:{'@':resolve(import.meta.dirname,'src')}},
  base:'/assets/client/',
  build:{outDir:'../web/client',emptyOutDir:true,chunkSizeWarningLimit:700}
});
