/**
 * 俄罗斯方块游戏后端应用主文件
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');

const config = require('./config/app');
const database = require('./config/database');
const logger = require('./utils/logger');
const { sendResponse } = require('./utils/response');
const {
  notFoundHandler,
  globalErrorHandler,
  performanceMonitor,
  setupProcessErrorHandlers
} = require('./middleware/errorHandler');

// 导入路由
const gamesRouter = require('./routes/games');
const leaderboardRouter = require('./routes/leaderboard');
const playersRouter = require('./routes/players');

// 创建Express应用
const app = express();

// 信任代理（用于获取真实IP）
app.set('trust proxy', 1);

// 安全中间件
app.use(helmet(config.security.helmet));

// CORS配置
app.use(cors({
  origin: config.cors.origin,
  credentials: config.cors.credentials,
  methods: config.cors.methods,
  allowedHeaders: config.cors.allowedHeaders
}));

// 压缩中间件
app.use(compression());

// 请求解析中间件
app.use(express.json({ limit: config.api.maxRequestSize }));
app.use(express.urlencoded({ extended: true, limit: config.api.maxRequestSize }));

// 请求日志中间件
if (config.server.isDevelopment) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message) => logger.http(message.trim())
    }
  }));
}

// 性能监控中间件
app.use(performanceMonitor);

// 统一响应格式中间件
app.use(sendResponse);

// 限流中间件
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: config.rateLimit.message,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: config.rateLimit.skipSuccessfulRequests,
  handler: (req, res) => {
    logger.warn('请求频率限制触发', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      url: req.originalUrl
    });
    res.tooManyRequests();
  }
});

app.use(limiter);

// 健康检查路由
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await database.healthCheck();

    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.server.env,
      version: process.env.npm_package_version || '1.0.0',
      services: {
        database: dbHealth,
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100,
          external: Math.round(process.memoryUsage().external / 1024 / 1024 * 100) / 100
        },
        cpu: {
          loadAverage: process.loadavg()
        }
      }
    };

    // 检查所有服务状态
    const allHealthy = dbHealth.status === 'healthy';

    if (!allHealthy) {
      health.status = 'unhealthy';
      return res.status(503).json(health);
    }

    res.json(health);
  } catch (error) {
    logger.error('健康检查失败', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// API信息路由
app.get('/api', (req, res) => {
  res.success({
    name: '俄罗斯方块游戏 API',
    version: '1.0.0',
    description: '俄罗斯方块游戏后端API服务',
    environment: config.server.env,
    endpoints: {
      games: '/api/v1/games',
      leaderboard: '/api/v1/leaderboard',
      players: '/api/v1/players',
      health: '/health'
    },
    documentation: 'https://api-docs.example.com',
    contact: {
      name: '007 TECH CO.',
      email: 'support@007tech.com'
    }
  }, 'API信息获取成功');
});

// API路由
app.use(`${config.api.prefix}/games`, gamesRouter);
app.use(`${config.api.prefix}/leaderboard`, leaderboardRouter);
app.use(`${config.api.prefix}/players`, playersRouter);

// 根路由重定向
app.get('/', (req, res) => {
  res.redirect('/api');
});

// 404错误处理
app.use(notFoundHandler);

// 全局错误处理
app.use(globalErrorHandler);

// 启动服务器
async function startServer() {
  try {
    // 设置进程错误处理
    setupProcessErrorHandlers();

    // 连接数据库
    logger.info('正在连接数据库...');
    await database.connect(config.database.uri, config.database.options);

    // 创建数据库索引
    logger.info('正在创建数据库索引...');
    await database.createIndexes();

    // 启动HTTP服务器
    const server = app.listen(config.server.port, config.server.host, () => {
      logger.info(`🚀 服务器启动成功！`);
      logger.info(`📍 地址: http://${config.server.host}:${config.server.port}`);
      logger.info(`🌍 环境: ${config.server.env}`);
      logger.info(`📊 健康检查: http://${config.server.host}:${config.server.port}/health`);
      logger.info(`📖 API文档: http://${config.server.host}:${config.server.port}/api`);
    });

    // 设置服务器超时
    server.timeout = config.api.timeout;

    // 优雅关闭处理
    const gracefulShutdown = (signal) => {
      logger.info(`收到 ${signal} 信号，开始优雅关闭...`);

      server.close(async () => {
        logger.info('HTTP服务器已关闭');

        try {
          await database.disconnect();
          logger.info('数据库连接已关闭');
          process.exit(0);
        } catch (error) {
          logger.error('关闭数据库连接时发生错误:', error);
          process.exit(1);
        }
      });

      // 强制关闭超时
      setTimeout(() => {
        logger.error('强制关闭服务器');
        process.exit(1);
      }, 10000);
    };

    // 监听关闭信号
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // 处理未捕获的异常
    process.on('uncaughtException', (error) => {
      logger.error('未捕获的异常:', error);
      if (config.server.isProduction) {
        gracefulShutdown('uncaughtException');
      }
    });

    // 处理未处理的Promise拒绝
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('未处理的Promise拒绝:', { reason, promise });
      if (config.server.isProduction) {
        gracefulShutdown('unhandledRejection');
      }
    });

    return server;
  } catch (error) {
    logger.error('服务器启动失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件，则启动服务器
if (require.main === module) {
  startServer();
}

module.exports = app;