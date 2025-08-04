// 前端调用示例 - 适用于各种前端框架

// ===== Axios 配置示例 =====
const axios = require('axios');

// 创建axios实例
const apiClient = axios.create({
  baseURL: 'http://localhost:3000',
  timeout: 60000,
  withCredentials: true, // 允许携带凭证
  headers: {
    'Content-Type': 'application/json'
  }
});

// 请求拦截器
apiClient.interceptors.request.use(
  (config) => {
    // 添加自定义请求头
    config.headers['X-Requested-With'] = 'XMLHttpRequest';
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 403) {
      console.error('CORS错误：跨域请求被拒绝');
    }
    return Promise.reject(error);
  }
);

// ===== 职位过滤函数 =====
async function filterJob(prompt, jobBaseInfo, jobExtInfo) {
  try {
    const response = await apiClient.post('/api/job/filter/one', {
      prompt,
      jobBaseInfo,
      jobExtInfo
    });

    return response.data;
  } catch (error) {
    console.error('职位过滤失败:', error);
    throw error;
  }
}

// ===== 使用示例 =====
async function example() {
  const testData = {
    prompt: "我是一名前端开发工程师，有3年工作经验，熟悉React、Vue、Node.js，期望薪资15k-25k，希望在北京工作",
    jobBaseInfo: {
      jobName: "前端开发工程师",
      salaryDesc: "30-45K·16薪",
      cityName: "北京",
      experienceName: "5-10年",
      degreeName: "本科",
      jobLabels: ["Vue", "JavaScript", "HTML5", "React", "前端开发经验", "Angular"],
      encryptJobId: "d081de2c9c4e5c0b03B62dm4F1BQ",
      postDescription: "医疗产品前端开发，负责北大医疗智慧服务平台...",
      brandName: "华猎",
      bossName: "谢先生",
      bossTitle: "猎头顾问"
    },
    jobExtInfo: {
      brandIndustry: "医疗服务",
      brandScaleName: "1000-9999人",
      skills: ["Vue", "JavaScript", "React", "Angular", "HTML5", "前端开发经验"],
      welfareList: []
    }
  };

  try {
    console.log('🔍 开始过滤职位...');
    const result = await filterJob(
      testData.prompt,
      testData.jobBaseInfo,
      testData.jobExtInfo
    );

    console.log('✅ 过滤结果:', result);

    // 直接判断推荐结果
    if (result.data.recommendation) {
      console.log('🎯 推荐这个职位');
      console.log('评分:', result.data.score);
      console.log('推荐理由:', result.data.reasons);
    } else {
      console.log('❌ 不推荐这个职位');
      console.log('评分:', result.data.score);
      console.log('不推荐理由:', result.data.reasons);
    }

  } catch (error) {
    console.error('❌ 请求失败:', error.message);
  }
}

// ===== React/Vue 组件示例 =====

// React Hook 示例
function useJobFilter() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const filterJob = async (prompt, jobBaseInfo, jobExtInfo) => {
    setLoading(true);
    setError(null);
    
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

// Vue Composition API 示例
function useJobFilter() {
  const loading = ref(false);
  const error = ref(null);
  const result = ref(null);

  const filterJob = async (prompt, jobBaseInfo, jobExtInfo) => {
    loading.value = true;
    error.value = null;
    
    try {
      const response = await apiClient.post('/api/job/filter/one', {
        prompt,
        jobBaseInfo,
        jobExtInfo
      });
      
      result.value = response.data;
      return response.data;
    } catch (err) {
      error.value = err.message;
      throw err;
    } finally {
      loading.value = false;
    }
  };

  return { filterJob, loading, error, result };
}

// ===== 批量过滤示例 =====
async function filterJobsBatch(prompt, jobs) {
  try {
    const response = await apiClient.post('/api/job/filter/batch', {
      prompt,
      jobs
    });

    return response.data;
  } catch (error) {
    console.error('批量过滤失败:', error);
    throw error;
  }
}

// ===== 错误处理示例 =====
function handleApiError(error) {
  if (error.response) {
    // 服务器响应了错误状态码
    switch (error.response.status) {
      case 400:
        console.error('请求参数错误:', error.response.data.message);
        break;
      case 403:
        console.error('CORS错误：跨域请求被拒绝');
        break;
      case 500:
        console.error('服务器内部错误:', error.response.data.message);
        break;
      default:
        console.error('请求失败:', error.response.data.message);
    }
  } else if (error.request) {
    // 请求已发出但没有收到响应
    console.error('网络错误：无法连接到服务器');
  } else {
    // 其他错误
    console.error('请求配置错误:', error.message);
  }
}

// 导出函数
module.exports = {
  filterJob,
  filterJobsBatch,
  apiClient,
  handleApiError
};

// 如果直接运行此文件，执行示例
if (require.main === module) {
  example();
} 