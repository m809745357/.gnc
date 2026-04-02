// cli/src/utils/proxy-validator.mjs
import { z } from 'zod';

/**
 * 代理配置验证模式
 */
export const proxyConfigSchema = z.object({
  enabled: z.boolean().default(true),
  port: z.number().int().min(1).max(65535).default(3000),
  mode: z.enum(['embedded', 'standalone']).default('standalone'),

  cache: z.object({
    enabled: z.boolean().default(true),
    ttl: z.number().int().positive().max(86400).default(3600),
    maxSize: z.number().int().positive().max(10000).default(1000)
  }).default({}),

  rateLimit: z.object({
    enabled: z.boolean().default(true),
    requestsPerMinute: z.number().int().positive().max(1000).default(60),
    burst: z.number().int().positive().max(100).default(10)
  }).default({}),

  retry: z.object({
    enabled: z.boolean().default(true),
    maxRetries: z.number().int().min(0).max(10).default(3),
    backoffMs: z.number().int().positive().default(1000),
    maxBackoffMs: z.number().int().positive().default(60000),
    retryableStatuses: z.array(z.number()).default([429, 500, 502, 503, 504])
  }).default({}),

  mock: z.object({
    enabled: z.boolean().default(false),
    latencyMs: z.number().int().min(0).max(30000).default(500)
  }).default({}),

  logging: z.object({
    enabled: z.boolean().default(true),
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    includeBody: z.boolean().default(false)
  }).default({}),

  timeout: z.number().int().positive().max(300000).default(120000)
}).default({});

/**
 * 验证代理配置
 */
export async function validateProxyConfig(config) {
  try {
    return await proxyConfigSchema.parseAsync(config);
  } catch (error) {
    const errors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Invalid proxy configuration:\n${errors}`);
  }
}
