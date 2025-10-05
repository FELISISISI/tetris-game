/**
 * 应用配置文件
 * 包含应用级的配置选项
 */

const dotenv = require('dotenv');

// 加载环境变量
dotenv.config();

const config = {
  // 服务器配置
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost',
    env: process.env.NODE_ENV || 'development',
    isProduction: process.env.NODE_ENV === 'production',
    isDevelopment: process.env.NODE_ENV === 'development'
  },

  // 数据库配置
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/tetris_game',
    testUri: process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017/tetris_game_test',
    options: {
      maxPoolSize: parseInt(process.env.DB_MAX_POOL_SIZE) || 10,
      serverSelectionTimeoutMS: parseInt(process.env.DB_SERVER_SELECTION_TIMEOUT) || 5000,
      socketTimeoutMS: parseInt(process.env.DB_SOCKET_TIMEOUT) || 45000
    }
  },

  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'your_super_secret_jwt_key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
    issuer: process.env.JWT_ISSUER || 'tetris-game',
    audience: process.env.JWT_AUDIENCE || 'tetris-players'
  },

  // 密码加密配置
  bcrypt: {
    saltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12
  },

  // CORS配置
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: process.env.CORS_CREDENTIALS === 'true',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  },

  // 日志配置
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log',
    maxSize: process.env.LOG_MAX_SIZE || '20m',
    maxFiles: process.env.LOG_MAX_FILES || '14d',
    // 日志级别
    levels: {
      error: 0,
      warn: 1,
      info: 2,
      http: 3,
      verbose: 4,
      debug: 5,
      silly: 6
    }
  },

  // 限流配置
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW) * 60 * 1000 || 15 * 60 * 1000, // 15分钟
    max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // 每个IP最多100次请求
    skipSuccessfulRequests: process.env.RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS === 'true',
    message: {
      error: '请求过于频繁，请稍后再试',
      code: 429
    }
  },

  // 游戏配置
  game: {
    maxScore: parseInt(process.env.MAX_SCORE) || 9999999,
    maxLevel: parseInt(process.env.MAX_LEVEL) || 99,
    maxLines: parseInt(process.env.MAX_LINES) || 9999,
    maxPlayTime: parseInt(process.env.MAX_PLAY_TIME) || 86400, // 24小时
    gameModes: ['classic', 'timed', 'custom'],
    defaultGameMode: 'classic',
    linePoints: [0, 100, 300, 500, 800], // 0, 1, 2, 3, 4行的得分
    levelInterval: 10, // 每10行升一级
    baseDropInterval: 1000, // 基础下落间隔(毫秒)
    speedIncrease: 100 // 每级速度增加量(毫秒)
  },

  // 缓存配置
  cache: {
    ttl: {
      leaderboard: parseInt(process.env.CACHE_TTL_LEADERBOARD) || 300, // 5分钟
      stats: parseInt(process.env.CACHE_TTL_STATS) || 3600, // 1小时
      settings: parseInt(process.env.CACHE_TTL_SETTINGS) || 1800 // 30分钟
    }
  },

  // 排行榜配置
  leaderboard: {
    defaultLimit: 10,
    maxLimit: 100,
    timeRanges: {
      today: 1,
      week: 7,
      month: 30,
      all: 0
    }
  },

  // 上传配置
  upload: {
    maxFileSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif'],
    avatarPath: 'uploads/avatars/'
  },

  // API配置
  api: {
    version: 'v1',
    prefix: '/api/v1',
    timeout: 30000, // 30秒
    maxRequestSize: '10mb'
  },

  // 安全配置
  security: {
    helmet: {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"]
        }
      }
    },
    sessionSecret: process.env.SESSION_SECRET || 'your_session_secret',
    cookieName: 'tetris_session',
    cookieMaxAge: 24 * 60 * 60 * 1000 // 24小时
  },

  // 监控配置
  monitoring: {
    enabled: process.env.ENABLE_METRICS === 'true',
    port: parseInt(process.env.METRICS_PORT) || 9090,
    healthCheckInterval: 30000 // 30秒
  },

  // 开发配置
  development: {
    swaggerEnabled: true,
    mockDataEnabled: true,
    hotReloadEnabled: true
  },

  // 测试配置
  test: {
    cleanupOnStart: true,
    useTestDatabase: true,
    timeout: 10000
  }
};

// 验证必要的环境变量
const requiredEnvVars = ['JWT_SECRET'];
if (config.server.isProduction) {
  requiredEnvVars.push('MONGODB_URI');
}

requiredEnvVars.forEach(envVar => {
  if (!process.env[envVar]) {
    console.error(`错误: 缺少必要的环境变量 ${envVar}`);
    if (config.server.isProduction) {
      process.exit(1);
    }
  }
});

module.exports = config;