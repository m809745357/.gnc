const db = require('../db/mysql');
const fs = require('fs-extra');
const path = require('path');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 规范化扩展对象
 */
function normalizeExtension(ext) {
  if (!ext) return null;
  return {
    id: ext.id,
    name: ext.name,
    type: ext.type,
    description: ext.description,
    content: ext.content,
    tags: ext.tags ? JSON.parse(ext.tags) : [],
    category: ext.category,
    version: ext.version,
    author: ext.author,
    createdAt: ext.created_at,
    updatedAt: ext.updated_at
  };
}

module.exports = {
  normalizeExtension
};
