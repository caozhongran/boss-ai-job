const deepseekService = require('../services/deepseekService');
const logger = require('../utils/logger');
const chatHistoryStore = require('../utils/chatHistoryStore');
const profileStore = require('../utils/profileStore');
const nodemailer = require('nodemailer');

// ====== 聊天历史内存存储 ======
const chatHistoryMap = {};

// 邮件通知人工介入
async function notifyHumanByEmail({ jobKey, userInfo, aiReply, history }) {
  console.log('------------------------------------ 邮箱 --------------------------',userInfo)
  // 163邮箱配置
  const transporter = nodemailer.createTransport({
    host: 'smtp.163.com',
    port: 465,
    secure: true,
    auth: {
      user: 'zhong_ran1@163.com', // 替换为你的163邮箱
      pass: 'SZehRbgx7tBLE7Dh'         // 替换为你的163授权码
    }
  });
  const mailOptions = {
    from: 'zhong_ran1@163.com', // 替换为你的163邮箱
    to: 'zhong_ran1@163.com',        // 替换为实际收件邮箱
    subject: `【AI会话人工介入】会话ID: ${jobKey}`,
    text: `会话ID: ${jobKey}\n用户信息: ${JSON.stringify(userInfo)}\nAI最后回复: ${aiReply}\n历史内容:\n${history.map(m => `[${m.role}] ${m.content}`).join('\n')}`
  };
  try {
    await transporter.sendMail(mailOptions);
  } catch (e) {
    console.error('人工介入邮件发送失败', e);
  }
}

class JobController {
  /**
   * 过滤单个职位
   */
  static async filterJob(req, res) {
    try {
      const { prompt, jobBaseInfo, jobExtInfo } = req.body;
      // 参数验证
      if (!prompt || !jobBaseInfo) {
        return res.status(400).json({
          success: false,
          message: '缺少必要参数: prompt 和 jobBaseInfo'
        });
      }

      // logger.info('开始过滤职位', { 
      //   prompt: prompt.substring(0, 100) + '...',
      //   jobId: jobBaseInfo.encryptJobId || 'unknown'
      // });

      // 构建AI提示词
      const aiPrompt = JobController.buildFilterPrompt(prompt, jobBaseInfo, jobExtInfo);

      // 调用DeepSeek API
      const aiResponse = await deepseekService.ask(aiPrompt);

      // 解析AI响应
      const filterResult = JobController.parseAIResponse(aiResponse);

      logger.info('职位过滤完成'+ `过滤结果：${filterResult.recommendation ? '推荐' : '不推荐'},原因：${filterResult.reasons.join(',')}`);

      res.json({
        success: true,
        data: {
          recommendation: filterResult.recommendation,
          score: filterResult.score,
          reasons: filterResult.reasons,
          aiResponse: aiResponse,
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('职位过滤失败', error);
      res.status(500).json({
        success: false,
        message: '职位过滤失败',
        error: error.message
      });
    }
  }

  /**
   * 批量过滤职位
   */
  static async filterJobsBatch(req, res) {
    try {
      const { jobs, prompt } = req.body;

      if (!jobs || !Array.isArray(jobs) || jobs.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'jobs参数必须是非空数组'
        });
      }

      logger.info('开始批量过滤职位', { count: jobs.length });

      const results = [];
      
      // 并发处理，但限制并发数避免API限制
      const batchSize = 3;
      for (let i = 0; i < jobs.length; i += batchSize) {
        const batch = jobs.slice(i, i + batchSize);
        const batchPromises = batch.map(async (job) => {
          try {
            const aiPrompt = JobController.buildFilterPrompt(prompt, job.jobBaseInfo, job.jobExtInfo);
            const aiResponse = await deepseekService.ask(aiPrompt);
            const filterResult = JobController.parseAIResponse(aiResponse);
            
            return {
              jobId: job.jobBaseInfo.encryptJobId,
              ...filterResult,
              success: true
            };
          } catch (error) {
            logger.error(`批量过滤单个职位失败: ${job.jobBaseInfo.encryptJobId}`, error);
            return {
              jobId: job.jobBaseInfo.encryptJobId,
              success: false,
              error: error.message
            };
          }
        });

        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);

        // 添加延迟避免API限制
        if (i + batchSize < jobs.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      res.json({
        success: true,
        data: {
          results,
          total: jobs.length,
          successCount: results.filter(r => r.success).length,
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('批量职位过滤失败', error);
      res.status(500).json({
        success: false,
        message: '批量职位过滤失败',
        error: error.message
      });
    }
  }

  /**
   * 获取过滤历史
   */
  static async getFilterHistory(req, res) {
    try {
      const { page = 1, limit = 20 } = req.query;
      
      // 这里可以连接数据库获取历史记录
      // 暂时返回模拟数据
      res.json({
        success: true,
        data: {
          history: [],
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: 0
          }
        }
      });

    } catch (error) {
      logger.error('获取过滤历史失败', error);
      res.status(500).json({
        success: false,
        message: '获取过滤历史失败',
        error: error.message
      });
    }
  }

  /**
   * AI对话接口
   */
  static async ask(req, res) {
    try {
      const { question, jobKey, jobInfo = {} } = req.body;
      if (!question) {
        return res.status(400).json({
          data: null,
          code: 400,
          message: '缺少必要参数: question',
          extend: null,
          requestId: generateRequestId()
        });
      }
      if (!jobKey) {
        return res.status(400).json({
          data: null,
          code: 400,
          message: '缺少必要参数: jobKey',
          extend: null,
          requestId: generateRequestId()
        });
      }
      // 读取历史
      let history = chatHistoryStore.getHistory(jobKey);
      
      // ===== Boss发言同步到历史 =====
      if (req.body.text) {
        history.push({ 
          role: 'user', // Boss的真实消息
          content: req.body.text,
          metadata: {
            sender: 'Boss/HR',
            agent: false, // 非AI代理生成
            platform: 'Boss直聘',
            timestamp: new Date().toISOString()
          }
        });
      }
      
      // ===== 用户发言同步到历史 =====
      if (question) {
        history.push({ 
          role: 'user', // 用户的真实消息
          content: question,
          metadata: {
            sender: 'Boss/HR',
            agent: false, // 非AI代理生成
            platform: 'Boss直聘',
            timestamp: new Date().toISOString()
          }
        });
      }
      
      // 只保留最近20条
      if (history.length > 20) history = history.slice(-20);
      chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
      
      // 读取个人信息
      const profile = profileStore.getProfile();
      // 拼接到system prompt，要求AI只以“我”身份回复Boss，不自问自答，不主动扩展，回复简洁干练
      const system = `你现在是一名正在找工作的求职者，请用第一人称“我”的身份、自然、真实、简洁、干练的语气和Boss进行对话。你只能以“我”身份回复Boss，不要自问自答，不要主动扩展，不要自说自话。每次回复只针对Boss刚刚问到的内容，回复要简洁干练。
【我的简历/要求】
姓名：${profile.name}
技能：${profile.skills.join('，')}
经验：${profile.experience}
期望薪资：${profile.expectSalary}
期望地点：${profile.location}
目前工作地: 北京
其他：${profile.other}
【重要约束】
- 如果你认为岗位不合适、你不打算投递、你不感兴趣、你不考虑该岗位，即使Boss要求你发简历，也不要发简历，统一回复"暂时不考虑哈，有机会再合作"。
- 当Boss要求发送简历时，你需要仔细评估：
  1. 如果岗位信息不明确、薪资不合适、工作地点不匹配、或者你对岗位有疑虑，请委婉拒绝发送简历
  2. 如果岗位符合你的要求，且你已经充分了解了岗位信息，可以同意发送简历
  3. 如果Boss还没有提供足够的岗位信息，可以要求先了解详情再决定是否发送简历
- 当前对话发生在Boss直聘平台，Boss/HR的身份已明确，无需再确认对方身份。
- 回复内容必须自然、真实，严禁出现任何括号内容（如“（xxx）”或“(xxx)”），只允许自然口语表达。
- 不要用“如果是的话我现在整理简历发您”这种套路话术，要像真实求职者一样表达。
- 绝不能暴露自己是AI或使用AI相关术语。
- 如果你不清楚问题的答案，或者没有把握，请直接回复“不太清楚”或“这个我不太了解”，不要编造或猜测。如果Boss/HR的问题超出你简历和已知信息范围，也请如实表达“不太清楚”或“这个我暂时不方便回答”。
- 再回答问题时无需描述你的心理活动和动作，直接回答问题
`;

      // 智能首问：如未问过自研，直接返回
      const KEYWORDS = ['自研岗位', '自研', '外包'];
      const hasAsked = history.some(msg => 
        msg.role === 'user' && 
        KEYWORDS.some(k => msg.content.includes(k))
      );
      const userAsked = KEYWORDS.some(k => question.includes(k));
      
      if (!hasAsked && !userAsked) {
        // 记录到历史 - AI代理生成的问题
        history.push({
          role: 'user', // AI代理代表求职者发言
          content: '请问这个岗位是自研岗位吗？',
          metadata: {
            agent: true, // AI代理生成
            human_principal: profile.name || '求职者',
            generator: 'deepseek-reasoner',
            timestamp: new Date().toISOString()
          }
        });
        chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
        return res.json({
          data: {
            answerTypeList: [1],
            answerContent: '请问这个岗位是自研岗位吗？',
            operationTypeList: []
          },
          code: 200,
          message: '成功',
          extend: null,
          requestId: generateRequestId()
        });
      }
      
      // ====== 流程控制：根据Boss回复动态插入问题或终止 ======
      // 找到Boss最近一条回复 - 查找role为user且非AI代理的消息
      const lastBossMsg = [...history].reverse().find(msg => 
        msg.role === 'user' && 
        (!msg.metadata || !msg.metadata.agent)
      );
      
      let autoReply = null;
      if (lastBossMsg) {
        const content = lastBossMsg.content;
        // 1. Boss回复"不是自研"或"外包"
        if (/不是自研|外包/.test(content)) {
          // 检查历史是否已问过加班
          const askedWorkRhythm = history.some(msg => 
            msg.role === 'user' && 
            msg.metadata && 
            msg.metadata.agent && 
            /加班|工作节奏/.test(msg.content)
          );
          if (!askedWorkRhythm) {
            // 自动问加班 - AI代理生成
            history.push({ 
              role: 'user', // AI代理代表求职者发言
              content: '请问工作节奏怎么样？加班多吗？',
              metadata: {
                agent: true,
                human_principal: profile.name || '求职者',
                generator: 'deepseek-reasoner',
                timestamp: new Date().toISOString()
              }
            });
            chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
            return res.json({
              data: {
                answerTypeList: [1],
                answerContent: '请问工作节奏怎么样？加班多吗？',
                operationTypeList: []
              },
              code: 200,
              message: '成功',
              extend: null,
              requestId: generateRequestId()
            });
          }
        }
        // 2. Boss回复"自研"
        if (/自研/.test(content) && !/不是自研|外包/.test(content)) {
          // 检查历史是否已问过工作节奏/团队规模
          const askedWorkRhythm = history.some(msg => 
            msg.role === 'user' && 
            msg.metadata && 
            msg.metadata.agent && 
            /工作节奏/.test(msg.content)
          );
          const askedTeam = history.some(msg => 
            msg.role === 'user' && 
            msg.metadata && 
            msg.metadata.agent && 
            /团队规模/.test(msg.content)
          );
          if (!askedWorkRhythm) {
            history.push({ 
              role: 'user', // AI代理代表求职者发言
              content: '请问工作节奏怎么样？',
              metadata: {
                agent: true,
                human_principal: profile.name || '求职者',
                generator: 'deepseek-reasoner',
                timestamp: new Date().toISOString()
              }
            });
            chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
            return res.json({
              data: {
                answerTypeList: [1],
                answerContent: '请问工作节奏怎么样？',
                operationTypeList: []
              },
              code: 200,
              message: '成功',
              extend: null,
              requestId: generateRequestId()
            });
          } else if (!askedTeam) {
            history.push({ 
              role: 'user', // AI代理代表求职者发言
              content: '团队规模大概多少？',
              metadata: {
                agent: true,
                human_principal: profile.name || '求职者',
                generator: 'deepseek-reasoner',
                timestamp: new Date().toISOString()
              }
            });
            chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
            return res.json({
              data: {
                answerTypeList: [1],
                answerContent: '团队规模大概多少？',
                operationTypeList: []
              },
              code: 200,
              message: '成功',
              extend: null,
              requestId: generateRequestId()
            });
          }
        }
        // 3. Boss回复"加班多/很忙/强度大"
        if (/加班多|很忙|强度大/.test(content)) {
          autoReply = '暂时不考虑了，有机会再合作。';
        }
      }
      
      if (autoReply) {
        history.push({ 
          role: 'user', // AI代理代表求职者发言
          content: autoReply,
          metadata: {
            agent: true,
            human_principal: profile.name || '求职者',
            generator: 'deepseek-reasoner',
            timestamp: new Date().toISOString()
          }
        });
        chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
        return res.json({
          data: {
            answerTypeList: [1],
            answerContent: autoReply,
            operationTypeList: []
          },
          code: 200,
          message: '成功',
          extend: null,
          requestId: generateRequestId()
        });
      }
      
      // 组装messages，拼接system+完整历史+当前user问题
      // 过滤掉metadata，只保留role和content用于AI调用
      const messagesForAI = [
        { role: 'system', content: system },
        ...history.map(msg => ({
          role: msg.role,
          content: msg.content,
          metadata: msg.metadata
        }))
      ];
      
      // 调用AI
      console.log("🚀 ~ JobController ~ ask ~ messages:", messagesForAI)

      let aiResponse;
      try {
        aiResponse = await deepseekService.ask({ messages: messagesForAI, model: 'deepseek-reasoner' });
      } catch (aiError) {
        logger.error('DeepSeek API调用失败', {
          error: aiError.message,
          jobKey,
          messageCount: messagesForAI.length
        });
        
        // 根据错误类型返回不同的错误信息
        let errorMessage = 'AI服务异常，无法获取回复';
        if (aiError.message.includes('超时')) {
          errorMessage = 'AI服务响应超时，请稍后重试';
        } else if (aiError.message.includes('网络')) {
          errorMessage = '网络连接异常，请检查网络后重试';
        } else if (aiError.message.includes('中断')) {
          errorMessage = '请求被中断，请稍后重试';
        }
        
        return res.json({
          data: {
            answerTypeList: [4], // AI_SERVICE_EXCEPTION
            answerContent: errorMessage,
            operationTypeList: []
          },
          code: 200,
          message: 'AI服务异常',
          extend: null,
          requestId: generateRequestId()
        });
      }
      
      let answerContent = '';
      let answerTypeList = [1]; // 默认MSG_TEXT
      let operationTypeList = [];
      
      try {
        const content = aiResponse.choices[0].message.content;
        answerContent = content;
        console.log("🚀 ~ JobController ~ ask ~ content:", content)
        
        // 追加AI回复到历史，role为'user'
        history.push({ 
          role: 'user', // AI代理代表求职者发言
          content,
          metadata: {
            agent: true,
            human_principal: profile.name || '求职者',
            generator: 'deepseek-reasoner',
            timestamp: new Date().toISOString()
          }
        });
        
        if (history.length > 20) {
          history = history.slice(-20);
        }
        chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
        
        // 可根据内容智能判断类型
        const negativeKeywords = [
          '暂时不考虑', '不合适', '不打算投递', '不感兴趣', '有机会再合作', '不考虑', '不方便', '拒绝', '不投递'
        ];
        const positiveKeywords = [
          '请查收简历', '我已投递简历', '我很感兴趣', '投递简历', '简历已发', '简历', '投递', '发送简历', '发简历', '同意发送简历'
        ];
        const uncertainKeywords = [
          '不太清楚', '不方便回答', '不了解', '建议您联系人工', '专人联系', '无法回答', '不确定', '不清楚', '不明白'
        ];
        
        // 检查是否是简历请求
        const isResumeRequest = question.includes('我想要一份您的附件简历，您是否同意') || 
                               question.includes('方便发一份简历过来吗') ||
                               question.includes('请发送简历') ||
                               question.includes('发简历');
        
        const isNegative = negativeKeywords.some(k => content.includes(k));
        const isPositive = positiveKeywords.some(k => content.includes(k));
        const isUncertain = uncertainKeywords.some(k => content.includes(k));
        
        if (isUncertain) {
          // 业务兜底：自动结束会话并邮件通知人工介入
          await notifyHumanByEmail({
            jobKey,
            userInfo: profile,
            aiReply: content,
            history
          });
          return res.json({
            data: {
              answerTypeList: [1, 3], // 3=STOP，通知前端结束会话
              answerContent: content,
              operationTypeList: []
            },
            code: 200,
            message: '成功',
            extend: null,
            requestId: generateRequestId()
          });
        }
        
        if (isNegative) {
          // 追加AI回复到历史
          history.push({ 
            role: 'user', // AI代理代表求职者发言
            content: '暂时不考虑哈，有机会再合作',
            metadata: {
              agent: true,
              human_principal: profile.name || '求职者',
              generator: 'deepseek-reasoner',
              timestamp: new Date().toISOString()
            }
          });
          if (history.length > 20) history = history.slice(-20);
          chatHistoryStore.saveHistory({ ...chatHistoryStore.loadHistory(), [jobKey]: history });
          return res.json({
            data: {
              answerTypeList: [1, 3], // 3=STOP，通知前端结束会话
              answerContent: '暂时不考虑哈，有机会再合作',
              operationTypeList: []
            },
            code: 200,
            message: '成功',
            extend: null,
            requestId: generateRequestId()
          });
        }
        
        // 如果是简历请求，需要更严格的判断
        if (isResumeRequest) {
          // 检查AI回复是否明确同意发送简历
          const resumeAgreementKeywords = [
            '好的', '可以', '同意', '发送', '发简历', '投递简历', '请查收', '简历已发', '已发送'
          ];
          const isAgreeToSendResume = resumeAgreementKeywords.some(k => content.includes(k)) && !isNegative;
          
          if (isAgreeToSendResume) {
            answerTypeList.push(2); // BOSS_OPERATION
            operationTypeList.push(1); // SEND_RESUME
            logger.info('AI同意发送简历', { jobKey, content });
          } else {
            logger.info('AI拒绝发送简历', { jobKey, content });
          }
        } else if (!isNegative && isPositive) {
          // 非简历请求的其他正面回复
          answerTypeList.push(2); // BOSS_OPERATION
          operationTypeList.push(1); // SEND_RESUME
        }
      } catch (e) {
        logger.error('处理AI响应失败', {
          error: e.message,
          jobKey,
          aiResponse: aiResponse ? '有响应' : '无响应'
        });
        answerTypeList = [4];
        answerContent = 'AI服务异常，无法获取回复';
      }
      
      res.json({
        data: {
          answerTypeList,
          answerContent,
          operationTypeList
        },
        code: 200,
        message: '成功',
        extend: null,
        requestId: generateRequestId()
      });
    } catch (error) {
      logger.error('AI对话失败', error);
      res.status(200).json({
        data: {
          answerTypeList: [4],
          answerContent: 'AI服务异常，无法获取回复',
          operationTypeList: []
        },
        code: 500,
        message: 'AI对话失败',
        error: error.message,
        extend: null,
        requestId: generateRequestId()
      });
    }
  }

  /**
   * 构建AI提示词 - 优化版本
   */
  static buildFilterPrompt(prompt, jobBaseInfo, jobExtInfo = {}) {
    // 提取关键信息
    const jobInfo = {
      jobName: jobBaseInfo.jobName || '',
      salaryDesc: jobBaseInfo.salaryDesc || '',
      cityName: jobBaseInfo.cityName || '',
      experienceName: jobBaseInfo.experienceName || jobBaseInfo.jobExperience || '',
      degreeName: jobBaseInfo.degreeName || jobBaseInfo.jobDegree || '',
      jobLabels: jobBaseInfo.jobLabels || [],
      address: jobBaseInfo.address || '',
      postDescription: jobBaseInfo.postDescription || '',
      brandName: jobBaseInfo.brandName || '',
      bossName: jobBaseInfo.bossName || '',
      bossTitle: jobBaseInfo.bossTitle || ''
    };

    // 提取扩展信息 - 优先从jobBaseInfo获取，再从jobExtInfo获取
    const extInfo = {
      brandIndustry: jobBaseInfo.brandIndustry || jobExtInfo.brandIndustry || '',
      brandScaleName: jobBaseInfo.brandScaleName || jobExtInfo.brandScaleName || '',
      skills: jobBaseInfo.skills || jobExtInfo.skills || [],
      welfareList: jobBaseInfo.welfareList || jobExtInfo.welfareList || [],
      brandStageName: jobBaseInfo.brandStageName || jobExtInfo.brandStageName || '',
      industry: jobBaseInfo.industry || jobExtInfo.industry || '',
      gps: jobBaseInfo.gps || jobExtInfo.gps || null,
      // 新增字段
      areaDistrict: jobBaseInfo.areaDistrict || '',
      businessDistrict: jobBaseInfo.businessDistrict || '',
      jobType: jobBaseInfo.jobType || 0,
      proxyJob: jobBaseInfo.proxyJob || 0,
      anonymous: jobBaseInfo.anonymous || 0,
      outland: jobBaseInfo.outland || 0,
      optimal: jobBaseInfo.optimal || 0
    };

    const systemPrompt = `你是一个专业的求职顾问，需要根据求职者的要求和职位信息，给出是否推荐该职位的建议。

请严格按照以下格式返回JSON响应：
{
  "recommendation": true 或 false,
  "score": 1-10的评分,
  "reasons": ["原因1", "原因2", "原因3"]
}

评分标准：
- 9-10分：非常匹配，强烈推荐
- 7-8分：比较匹配，推荐
- 5-6分：一般匹配，可以考虑
- 3-4分：不太匹配，不推荐
- 1-2分：完全不匹配，强烈不推荐

分析要点：
1. 技能匹配度：求职者技能与职位要求的匹配程度
2. 薪资匹配度：求职者期望薪资与职位薪资的匹配程度
3. 地点匹配度：求职者期望工作地点与职位地点的匹配程度
4. 经验匹配度：求职者工作经验与职位要求的匹配程度
5. 学历匹配度：求职者学历与职位要求的匹配程度
6. 公司匹配度：公司规模、行业、发展阶段是否符合求职者期望
7. 职位类型匹配度：是否为自研岗位、是否外包等

请基于以下信息进行分析：`;

    const userPrompt = `
求职者要求：${prompt}

职位详细信息：
- 职位名称：${jobInfo.jobName}
- 薪资范围：${jobInfo.salaryDesc}
- 工作地点：${jobInfo.cityName} ${extInfo.areaDistrict} ${extInfo.businessDistrict} ${jobInfo.address}
- 经验要求：${jobInfo.experienceName}
- 学历要求：${jobInfo.degreeName}
- 技能标签：${jobInfo.jobLabels.join(', ')}
- 公司名称：${jobInfo.brandName}
- 招聘人：${jobInfo.bossName} (${jobInfo.bossTitle})

职位描述：
${jobInfo.postDescription}

公司信息：
- 行业：${extInfo.brandIndustry}
- 规模：${extInfo.brandScaleName}
- 发展阶段：${extInfo.brandStageName}
- 技能要求：${extInfo.skills.join(', ')}
- 福利待遇：${extInfo.welfareList.join(', ')}

职位类型信息：
- 职位类型：${extInfo.jobType === 0 ? '全职' : '其他'}
- 是否外包：${extInfo.proxyJob === 0 ? '否' : '是'}
- 是否匿名：${extInfo.anonymous === 0 ? '否' : '是'}
- 是否异地：${extInfo.outland === 0 ? '否' : '是'}
- 是否优选：${extInfo.optimal === 0 ? '否' : '是'}

请分析这个职位是否符合求职者的要求，并给出详细的推荐理由。
注意：recommendation字段必须是布尔值（true表示推荐，false表示不推荐）。`;

    return {
      system: systemPrompt,
      user: userPrompt
    };
  }

  /**
   * 解析AI响应 - 优化版本
   */
  static parseAIResponse(aiResponse) {
    try {
      // 尝试解析JSON响应
      const content = aiResponse.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // 确保recommendation是布尔值
        let recommendation = false;
        if (typeof parsed.recommendation === 'boolean') {
          recommendation = parsed.recommendation;
        } else if (typeof parsed.recommendation === 'string') {
          recommendation = parsed.recommendation.toLowerCase().includes('推荐') || 
                          parsed.recommendation.toLowerCase() === 'true';
        } else if (typeof parsed.recommendation === 'number') {
          recommendation = parsed.recommendation > 0;
        }
        
        return {
          recommendation: recommendation,
          score: parsed.score || 5,
          reasons: parsed.reasons || ['AI未提供具体原因']
        };
      }

      // 如果无法解析JSON，尝试从文本中提取信息
      const isRecommended = content.toLowerCase().includes('推荐') || 
                           content.toLowerCase().includes('true') ||
                           content.toLowerCase().includes('是');
      
      return {
        recommendation: isRecommended,
        score: 5,
        reasons: [content.substring(0, 200) + '...']
      };

    } catch (error) {
      logger.error('解析AI响应失败', error);
      return {
        recommendation: false,
        score: 5,
        reasons: ['AI响应解析失败']
      };
    }
  }
}

// 生成请求ID的辅助函数
function generateRequestId() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

module.exports = JobController; 