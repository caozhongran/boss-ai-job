const axios = require('axios');
const logger = require('../utils/logger');

class DeepSeekService {
  constructor() {
    this.apiUrl = process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1/chat/completions';
  }

  /**
   * 获取API密钥
   */
  getApiKey() {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      throw new Error('DEEPSEEK_API_KEY 环境变量未设置');
    }
    return apiKey;
  }

  /**
   * 调用DeepSeek API
   */
  async ask(prompt, options = {}) {
    try {
      const apiKey = this.getApiKey();
      let requestData;
      if (prompt.messages && Array.isArray(prompt.messages)) {
        // 支持多轮对话
        requestData = {
          model: options.model || prompt.model || 'deepseek-chat',
          messages: prompt.messages,
          temperature: options.temperature || prompt.temperature || 0.7,
          max_tokens: options.maxTokens || prompt.maxTokens || 2000,
          stream: false
        };
      } else {
        const {
          system = '你是一个有用的AI助手。',
          user = '',
          model = 'deepseek-chat',
          temperature = 0.7,
          maxTokens = 2000
        } = prompt;
        requestData = {
          model: options.model || model,
          messages: [
            {
              role: 'system',
              content: system
            },
            {
              role: 'user',
              content: user
            }
          ],
          temperature: options.temperature || temperature,
          max_tokens: options.maxTokens || maxTokens,
          stream: false
        };
      }
      logger.info('调用DeepSeek API', {
        model: requestData.model,
        temperature: requestData.temperature,
        maxTokens: requestData.max_tokens,
        messageCount: requestData.messages?.length || 0
      });
      
      const response = await axios.post(this.apiUrl, requestData, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000 // 增加到60秒超时
      });
      
      logger.info('DeepSeek API调用成功', {
        model: requestData.model,
        usage: response.data.usage
      });
      return response.data;
    } catch (error) {
      logger.error('DeepSeek API调用失败', {
        error: error.message,
        code: error.code,
        status: error.response?.status,
        data: error.response?.data,
        stack: error.stack
      });
      
      // 处理不同类型的错误
      if (error.response) {
        const { status, data } = error.response;
        switch (status) {
          case 401:
            throw new Error('DeepSeek API密钥无效');
          case 429:
            throw new Error('DeepSeek API请求频率超限，请稍后重试');
          case 500:
            throw new Error('DeepSeek API服务器错误');
          default:
            throw new Error(`DeepSeek API错误: ${data?.error?.message || error.message}`);
        }
      } else if (error.code === 'ECONNABORTED') {
        throw new Error('DeepSeek API请求超时，请稍后重试');
      } else if (error.code === 'ERR_NETWORK') {
        throw new Error('网络连接失败，请检查网络连接');
      } else if (error.message && error.message.includes('aborted')) {
        throw new Error('请求被中断，可能是网络不稳定，请稍后重试');
      } else {
        throw new Error(`网络错误: ${error.message}`);
      }
    }
  }

  /**
   * 测试API连接
   */
  async testConnection() {
    try {
      const testPrompt = {
        system: '你是一个测试助手。',
        user: '请回复"连接成功"'
      };

      const response = await this.ask(testPrompt, {
        temperature: 0,
        maxTokens: 10
      });

      return {
        success: true,
        message: 'DeepSeek API连接正常',
        response: response.choices[0].message.content
      };

    } catch (error) {
      return {
        success: false,
        message: 'DeepSeek API连接失败',
        error: error.message
      };
    }
  }

  /**
   * 获取可用模型列表
   */
  async getModels() {
    try {
      const apiKey = this.getApiKey();
      const response = await axios.get('https://api.deepseek.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      return response.data.data;

    } catch (error) {
      logger.error('获取模型列表失败', error);
      throw new Error('获取模型列表失败');
    }
  }
}

// 创建单例实例
const deepseekService = new DeepSeekService();

function removeBrackets(text) {
  return text.replace(/（[^）]*）/g, '').replace(/\([^\)]*\)/g, '');
}

// 包装原ask方法，自动去除括号内容
const originalAsk = DeepSeekService.prototype.ask;
DeepSeekService.prototype.ask = async function(prompt, options = {}) {
  const response = await originalAsk.call(this, prompt, options);
  if (response && response.choices && response.choices[0] && response.choices[0].message && response.choices[0].message.content) {
    response.choices[0].message.content = removeBrackets(response.choices[0].message.content);
  }
  return response;
};

module.exports = deepseekService; 