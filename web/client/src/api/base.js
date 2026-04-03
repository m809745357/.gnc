/**
 * API Base Configuration
 * 统一的 API 基础配置
 *
 * 开发环境: 使用相对路径，通过 Vite proxy 代理到后端
 * 生产环境: 可通过 VITE_API_URL 环境变量指定完整 API 地址
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export { API_BASE };
