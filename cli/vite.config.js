import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { defineConfig } from 'vite';

// ES Modules 中获取 __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Node.js 内置模块列表
const nodeBuiltins = [
  'fs', 'fs/promises', 'path', 'os', 'child_process', 'url', 'events',
  'util', 'net', 'crypto', 'http', 'https', 'worker_threads', 'stream',
  'buffer', 'tls', 'process', 'timers', 'zlib', 'querystring',
  'node:buffer', 'node:crypto', 'node:events', 'node:fs', 'node:http',
  'node:https', 'node:net', 'node:os', 'node:path', 'node:process',
  'node:stream', 'node:tls', 'node:url', 'node:util', 'node:zlib',
  'node:diagnostics_channel'
];

export default defineConfig({
  resolve: {
    // 禁用浏览器条件解析，使用 Node.js 条件
    conditions: ['node', 'default']
  },
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.mjs'),
      fileName: 'gnc',
      formats: ['es']
    },
    rollupOptions: {
      external: [
        'commander',
        'chalk',
        'protocol-registry',
        'node-notifier',
        'play-sound',
        'mysql2',
        '@clack/prompts',
        'zod',
        ...nodeBuiltins,
        'js-yaml',
        'semver',
        'shellwords'
      ],
      output: {
        banner: '#!/usr/bin/env node'
      }
    },
    target: 'node18',
    minify: false,
    sourcemap: true
  },
  css: false
});
