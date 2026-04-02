/**
 * Text Analysis Service
 * 使用 nodejieba 进行中文分词和关键词提取
 * 如果 nodejieba 不可用，使用简单的降级方案
 */

let nodejieba = null;
try {
  nodejieba = require('nodejieba');
} catch (error) {
  console.warn('nodejieba not available, using fallback text analysis');
}

/**
 * 敏感词配置
 */
const SENSITIVE_PATTERNS = [
  // API Keys
  /(?:api[_-]?key|apikey|api[_-]?secret|access[_-]?token)[\s:=]+[a-zA-Z0-9\-_]{20,}/gi,
  // 密码
  /(?:password|passwd|pwd)[\s:=]+[^\s]{4,}/gi,
  // Token
  /(?:bearer[\s:]+|token[\s:]+)[a-zA-Z0-9\-._~+/]+=*/gi,
  // 邮箱
  /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
  // IP 地址
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  // URL 中的敏感参数
  /[?&](?:token|key|secret|password|auth)=[^&\s]+/gi
];

/**
 * 过滤敏感数据
 * @param {string} text - 输入文本
 * @returns {object} { filteredText, hasSensitiveData, matchedPatterns }
 */
function filterSensitiveData(text) {
  if (!text || typeof text !== 'string') {
    return { filteredText: text || '', hasSensitiveData: false, matchedPatterns: [] };
  }

  let filteredText = text;
  const matchedPatterns = [];

  for (const pattern of SENSITIVE_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      matchedPatterns.push(...matches);
      filteredText = filteredText.replace(pattern, '[REDACTED]');
    }
  }

  return {
    filteredText,
    hasSensitiveData: matchedPatterns.length > 0,
    matchedPatterns
  };
}

/**
 * 提取关键词
 * @param {string} text - 输入文本
 * @param {number} topK - 返回前 K 个关键词
 * @returns {array} 关键词数组 [{ word, weight }]
 */
function extractKeywords(text, topK = 20) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  // 先过滤敏感数据
  const { filteredText } = filterSensitiveData(text);

  if (!nodejieba) {
    // 降级方案：简单的分词和统计
    return fallbackExtract(filteredText, topK);
  }

  try {
    // 使用 nodejieba 提取关键词
    const result = nodejieba.extract(filteredText, topK);

    return result.map(item => ({
      word: item.word,
      weight: item.weight
    }));
  } catch (error) {
    console.error('Keyword extraction error:', error.message);
    return fallbackExtract(filteredText, topK);
  }
}

/**
 * 降级关键词提取
 */
function fallbackExtract(text, topK) {
  // 按空白和标点符号分词
  const words = text
    .split(/[\s\s\u2000-\u206F\u2E00-\u2E7F\\'!"#$%&()*+,\-./:;<=>?@[\]^_`{|}~，。！？；：""''【】（）、《》]/)
    .filter(w => w.length >= 2)
    .map(w => w.toLowerCase());

  // 统计词频
  const freqMap = new Map();
  for (const word of words) {
    // 过滤常见的无意义词
    if (!['的', '是', '了', '在', '和', '与', '或', '及', '等', '很', '也', '都', '就', '还', '这', '那', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'may', 'might', 'must', 'can'].includes(word)) {
      freqMap.set(word, (freqMap.get(word) || 0) + 1);
    }
  }

  // 转换为数组并排序
  return Array.from(freqMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK)
    .map(([word, freq]) => ({ word, weight: freq }));
}

/**
 * 中文分词
 * @param {string} text - 输入文本
 * @returns {array} 分词数组
 */
function tokenize(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  // 先过滤敏感数据
  const { filteredText } = filterSensitiveData(text);

  if (!nodejieba) {
    // 降级方案：简单分词
    return filteredText.split(/[\s\s\u2000-\u206F\u2E00-\u2E7F\\'!"#$%&()*+,\-./:;<=>?@[\]^_`{|}~，。！？；：""''【】（）、《》）]/)
      .filter(w => w.length >= 2);
  }

  try {
    return nodejieba.cut(filteredText);
  } catch (error) {
    console.error('Tokenization error:', error.message);
    return [];
  }
}

/**
 * 检测指令模式
 * @param {string} text - 输入文本
 * @returns {object} { command, args } 或 null
 */
function detectCommand(text) {
  if (!text || typeof text !== 'string') {
    return null;
  }

  // 去除首尾空白
  const trimmed = text.trim();

  // 检测斜杠指令
  if (trimmed.startsWith('/')) {
    const parts = trimmed.split(/\s+/);
    const command = parts[0];
    const args = parts.slice(1).join(' ');

    return { command, args: args || null };
  }

  return null;
}

/**
 * 文本标签提取
 * @param {string} text - 输入文本
 * @returns {array} 标签数组
 */
function extractTags(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  // 先过滤敏感数据
  const { filteredText } = filterSensitiveData(text);

  const tags = [];

  // 检测代码相关
  if (/\b(function|class|const|let|var|import|export|return|if|else|for|while)\b/.test(filteredText)) {
    tags.push('code');
  }

  // 检测错误处理
  if (/\b(error|fix|debug|issue|problem|bug)\b/i.test(filteredText)) {
    tags.push('debug');
  }

  // 检测文档相关
  if (/\b(document|readme|comment|doc|说明|文档)\b/i.test(filteredText)) {
    tags.push('docs');
  }

  // 检测测试相关
  if (/\b(test|spec|mock|assert|测试)\b/i.test(filteredText)) {
    tags.push('test');
  }

  // 检测重构相关
  if (/\b(refactor|cleanup|optimize|重构|优化)\b/i.test(filteredText)) {
    tags.push('refactor');
  }

  return tags;
}

/**
 * 分析文本
 * @param {string} text - 输入文本
 * @returns {object} 分析结果
 */
function analyzeText(text) {
  if (!text || typeof text !== 'string') {
    return {
      keywords: [],
      tokens: [],
      command: null,
      tags: [],
      sensitiveData: { hasSensitiveData: false, matchedPatterns: [] }
    };
  }

  const sensitiveData = filterSensitiveData(text);
  const keywords = extractKeywords(text);
  const tokens = tokenize(text);
  const command = detectCommand(text);
  const tags = extractTags(text);

  return {
    keywords,
    tokens,
    command,
    tags,
    sensitiveData
  };
}

module.exports = {
  filterSensitiveData,
  extractKeywords,
  tokenize,
  detectCommand,
  extractTags,
  analyzeText,
  SENSITIVE_PATTERNS
};
