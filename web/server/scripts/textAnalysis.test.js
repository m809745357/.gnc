/**
 * Text Analysis Service Tests
 */

const {
  filterSensitiveData,
  extractKeywords,
  tokenize,
  detectCommand,
  extractTags,
  analyzeText
} = require('./textAnalysis');

console.log('Testing textAnalysis service...\n');

// Test 1: filterSensitiveData
console.log('1. Testing filterSensitiveData:');
const testCases = [
  '帮我写一个函数',
  'api_key=sk-1234567890abcdef',
  'password is mysecret123',
  'user@example.com'
];
testCases.forEach(text => {
  const result = filterSensitiveData(text);
  console.log(`  Input: "${text}"`);
  console.log(`  Filtered: "${result.filteredText}"`);
  console.log(`  Has sensitive: ${result.hasSensitiveData}\n`);
});

// Test 2: detectCommand
console.log('2. Testing detectCommand:');
const commandTests = [
  '/help me with this',
  'normal question',
  '/superpowers:brainstorming'
];
commandTests.forEach(text => {
  const result = detectCommand(text);
  console.log(`  Input: "${text}"`);
  console.log(`  Result: ${JSON.stringify(result)}\n`);
});

// Test 3: analyzeText
console.log('3. Testing analyzeText:');
const analysisText = '帮我重构这个函数，增加错误处理';
const analysis = analyzeText(analysisText);
console.log(`  Input: "${analysisText}"`);
console.log(`  Keywords: ${analysis.keywords.map(k => k.word).join(', ')}`);
console.log(`  Tags: ${analysis.tags.join(', ')}\n`);

console.log('All tests completed!');
