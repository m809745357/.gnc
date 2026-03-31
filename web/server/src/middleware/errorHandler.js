function errorHandler(err, req, res, next) {
  console.error('[Error]', err);

  // 已定义的错误状态码
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || '服务器内部错误';

  res.status(status).json({
    error: message,
    code,
    details: err.details || undefined
  });
}

module.exports = errorHandler;