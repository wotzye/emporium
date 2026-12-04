import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    // foto.html (photo mode for the online-room pictures) is published too, except in the single-file build
    rollupOptions: mode === 'single' ? undefined : { input: { main: 'index.html', foto: 'foto.html' } },
  },
}));
