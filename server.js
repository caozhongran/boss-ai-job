require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// 导入路由
const jobRoutes = require('./api/routes/jobRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// CORS配置
const corsOptions = {
  origin: function (origin, callback) {
    // 允许的域名列表
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001', 
      'http://localhost:8080',
      'http://localhost:8081',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:8081',
      // 生产环境域名（根据实际情况配置）
      'https://your-frontend-domain.com'
    ];
    
    // 开发环境允许所有来源
    if (process.env.NODE_ENV === 'development') {
      callback(null, true);
      return;
    }
    
    // 生产环境检查来源
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // 允许携带凭证
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // 允许的HTTP方法
  allowedHeaders: [
    'Origin',
    'X-Requested-With', 
    'Content-Type',
    'Accept',
    'Authorization',
    'X-API-Key'
  ], // 允许的请求头
  exposedHeaders: ['Content-Length', 'X-Total-Count'], // 暴露的响应头
  maxAge: 86400 // 预检请求缓存时间（秒）
};

// 中间件
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(cors(corsOptions));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 添加CORS预检处理
app.options('*', cors(corsOptions));

// 健康检查
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'ai-job-filter-service',
    cors: 'enabled'
  });
});

// API路由
app.use('/api', jobRoutes);

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  // CORS错误特殊处理
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({
      success: false,
      message: '跨域请求被拒绝',
      error: 'CORS policy violation'
    });
  }
  
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : '未知错误'
  });
});

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '接口不存在'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 服务器启动成功，端口: ${PORT}`);
  console.log(`📝 健康检查: http://localhost:${PORT}/health`);
  console.log(`🔗 API文档: http://localhost:${PORT}/api`);
  console.log(`🌐 CORS状态: ${process.env.NODE_ENV === 'development' ? '开发模式（允许所有来源）' : '生产模式（限制来源）'}`);
}); 