# 基于ai-job二开的项目 用来对接前端求职助手，智能分析职位匹配度。 AI简历过滤服务

这是一个基于DeepSeek AI的简历过滤服务，用于对接前端求职助手，智能分析职位匹配度。

## 🚀 功能特性

- **智能职位过滤**: 基于AI分析职位与求职者需求的匹配度
- **批量处理**: 支持批量过滤多个职位
- **评分系统**: 1-10分评分机制，提供详细推荐理由
- **API接口**: RESTful API设计，易于集成
- **CORS支持**: 完善的跨域配置，支持前端开发
- **日志记录**: 完整的请求日志和错误追踪
- **错误处理**: 完善的错误处理和重试机制

## 📋 项目结构

```
ai-job-filter-service/
├── api/
│   ├── controllers/
│   │   └── jobController.js      # 职位控制器
│   ├── routes/
│   │   └── jobRoutes.js          # API路由
│   ├── services/
│   │   └── deepseekService.js    # DeepSeek API服务
│   └── utils/
│       └── logger.js             # 日志工具
├── logs/                         # 日志文件目录
├── server.js                     # 主服务器文件
├── package.json                  # 项目配置
├── env.example                   # 环境变量示例
├── frontend-example.js           # 前端调用示例
└── README.md                     # 项目说明
```

## 🛠️ 安装部署

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `env.example` 为 `.env` 并配置：

```bash
cp env.example .env
```

编辑 `.env` 文件：

```env
# 服务配置
PORT=3000
NODE_ENV=development

# DeepSeek API配置
DEEPSEEK_API_KEY=your_deepseek_api_key_here
DEEPSEEK_API_URL=https://api.deepseek.com/v1/chat/completions

# 日志配置
LOG_LEVEL=info
```

### 3. 启动服务

开发模式：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

## 🌐 CORS配置

服务已配置完善的CORS支持，支持前端跨域访问：

### 开发环境
- 允许所有来源访问
- 支持所有常用端口（3000, 3001, 8080, 8081等）

### 生产环境
- 限制特定域名访问
- 可在 `server.js` 中配置 `allowedOrigins` 数组

### 支持的请求头
- `Origin`
- `X-Requested-With`
- `Content-Type`
- `Accept`
- `Authorization`
- `X-API-Key`

### 测试CORS配置
```bash
npm run test-cors
```

## 📡 API接口

### 1. 健康检查

```http
GET /health
```

### 2. 单个职位过滤

```http
POST /api/job/filter/one
Content-Type: application/json

{
  "prompt": "求职者要求描述",
  "jobBaseInfo": {
    "jobName": "职位名称",
    "salaryDesc": "薪资范围",
    "cityName": "工作地点",
    "experienceName": "经验要求",
    "degreeName": "学历要求",
    "jobLabels": ["技能标签"],
    "encryptJobId": "职位ID",
    "postDescription": "职位描述",
    "brandName": "公司名称",
    "bossName": "招聘人姓名",
    "bossTitle": "招聘人职位"
  },
  "jobExtInfo": {
    "brandIndustry": "公司行业",
    "brandScaleName": "公司规模",
    "skills": ["技能要求"],
    "welfareList": ["福利待遇"]
  }
}
```

响应示例：
```json
{
  "success": true,
  "data": {
    "recommendation": true,
    "score": 8,
    "reasons": [
      "职位要求与求职者技能匹配度高",
      "薪资范围符合期望",
      "公司规模和发展前景良好"
    ],
    "aiResponse": "完整的AI响应",
    "timestamp": "2024-01-01T12:00:00.000Z"
  }
}
```

### 3. 批量职位过滤

```http
POST /api/job/filter/batch
Content-Type: application/json

{
  "prompt": "求职者要求描述",
  "jobs": [
    {
      "jobBaseInfo": { ... },
      "jobExtInfo": { ... }
    }
  ]
}
```

### 4. 获取过滤历史

```http
GET /api/job/filter/history?page=1&limit=20
```

## 💻 前端集成

### Axios配置示例

```javascript
import axios from 'axios';

const apiClient = axios.create({
  baseURL: 'http://localhost:3000',
  timeout: 60000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// 职位过滤函数
async function filterJob(prompt, jobBaseInfo, jobExtInfo) {
  const response = await apiClient.post('/api/job/filter/one', {
    prompt,
    jobBaseInfo,
    jobExtInfo
  });
  return response.data;
}

// 使用示例
const result = await filterJob(prompt, jobBaseInfo, jobExtInfo);
if (result.data.recommendation) {
  console.log('推荐这个职位');
} else {
  console.log('不推荐这个职位');
}
```

### React Hook示例

```javascript
import { useState } from 'react';

function useJobFilter() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const filterJob = async (prompt, jobBaseInfo, jobExtInfo) => {
    setLoading(true);
    try {
      const response = await apiClient.post('/api/job/filter/one', {
        prompt,
        jobBaseInfo,
        jobExtInfo
      });
      setResult(response.data);
      return response.data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { filterJob, loading, error, result };
}
```

详细的前端集成示例请参考 `frontend-example.js` 文件。

## 🔧 配置说明

### DeepSeek API配置

1. 注册DeepSeek账号并获取API密钥
2. 在 `.env` 文件中设置 `DEEPSEEK_API_KEY`
3. 可选：自定义API URL（默认使用官方地址）

### 日志配置

- `LOG_LEVEL`: 日志级别 (error, warn, info, debug)
- 日志文件自动保存在 `logs/` 目录
- 支持日志轮转和大小限制

### CORS配置

- 开发环境：允许所有来源
- 生产环境：限制特定域名
- 支持预检请求缓存
- 允许携带凭证

## 🧪 测试

```bash
# 完整测试
npm test

# 快速测试
npm run quick-test

# 优化功能测试
npm run test-optimized

# CORS配置测试
npm run test-cors
```

## 🚨 注意事项

1. **API限制**: DeepSeek API有调用频率限制，建议合理控制并发数
2. **超时设置**: 默认30秒超时，可根据网络情况调整
3. **错误处理**: 服务包含完善的错误处理机制
4. **CORS配置**: 生产环境请根据实际域名配置CORS策略
5. **安全性**: 生产环境请配置HTTPS

## 🔍 故障排除

### 常见问题

1. **CORS错误**
   - 检查前端请求的Origin是否在允许列表中
   - 确认服务是否正常运行
   - 查看CORS测试结果

2. **API密钥错误**
   - 检查 `.env` 文件中的 `DEEPSEEK_API_KEY` 是否正确
   - 确认API密钥是否有效

3. **网络连接问题**
   - 检查网络连接
   - 确认防火墙设置

4. **服务启动失败**
   - 检查端口是否被占用
   - 查看错误日志

### 日志查看

```bash
# 查看错误日志
tail -f logs/error.log

# 查看完整日志
tail -f logs/combined.log
```

## 📈 性能优化

1. **并发控制**: 批量处理时限制并发数为3
2. **请求缓存**: 可考虑添加Redis缓存
3. **数据库**: 可添加数据库存储过滤历史
4. **负载均衡**: 生产环境建议使用负载均衡
5. **CORS优化**: 预检请求缓存24小时

## 🤝 贡献指南

欢迎提交Issue和Pull Request来改进这个项目。

## 📄 许可证

MIT License


