import { defineConfig } from 'vite';
export default defineConfig({
  server: { hmr: false, watch: { ignored: ['**/*'] }, port: 5175, strictPort: true, host: '127.0.0.1' },
});
