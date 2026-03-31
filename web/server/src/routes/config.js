const express = require('express');
const router = express.Router();

// 占位路由，后续实现
router.get('/configs', (req, res) => {
  res.json([]);
});

module.exports = router;