const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');

// 简历过滤接口
router.post('/job/filter/one', jobController.filterJob);

// 批量过滤接口（可选）
router.post('/job/filter/batch', jobController.filterJobsBatch);

// 获取过滤历史
router.get('/job/filter/history', jobController.getFilterHistory);

// AI对话接口
router.post('/job/seeker/cloned/ask', jobController.ask);

module.exports = router; 