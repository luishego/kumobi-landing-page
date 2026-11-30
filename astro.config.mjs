// @ts-check
import { defineConfig } from 'astro/config';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';

import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  adapter: cloudflare(),
  vite: {
    // Convierte los `import x from './algo.wgsl'` en shaders preparados en build.
    plugins: [wgslVitePlugin({ minify: true })],
  },
});
