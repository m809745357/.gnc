import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { defineConfig } from 'vite';

// ES Modules 中获取 __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.mjs'),
      fileName: 'gnc',
      formats: ['es']
    },
    rollupOptions: {
      // 外部依赖，不打包进 bundle
      external: [
        'commander',
        'chalk',
        'protocol-registry',
        'node-notifier',
        'play-sound',
        'better-sqlite3',
        'zod',
        'fs',
        'fs/promises',
        'path',
        'os',
        'child_process',
        'url',
        'events',
        'util',
        'net',
        'crypto',
        'http',
        'https',
        'worker_threads'
      ],
      output: {
        // 确保 shebang 在第一行
        banner: '#!/usr/bin/env node'
      }
    },
    target: 'node18',
    minify: false,
    sourcemap: true
  },
  // 不需要 CSS 处理
  css: false
});
