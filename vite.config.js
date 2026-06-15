import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps asset paths relative so the build works on GitLab Pages
// (served under /<project>/) and when opened from a subpath.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist' },
});
