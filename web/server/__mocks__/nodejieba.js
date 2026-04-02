/**
 * nodejieba mock for Jest tests
 */

module.exports = {
  cut: function (text) {
    // 简单分词模拟
    return text.split(/\s+/).filter(w => w.length > 0);
  },

  extract: function (text, topK) {
    // 简单关键词提取模拟
    const words = text.split(/\s+/).filter(w => w.length > 1);
    return words.slice(0, topK).map((word, index) => ({
      word: word,
      weight: Math.max(1, 100 - index * 10)
    }));
  },

  tag: function (text) {
    return this.cut(text).map(word => ({ word, tag: 'n' }));
  }
};
