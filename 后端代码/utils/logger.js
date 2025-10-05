/**
 * 日志工具
 * 基于Winston的日志系统
 */

const winston = require('winston');
const path = require('path');
const config = require('../config/app');

// 自定义日志格式
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;

    // 添加元数据
    if (Object.keys(meta).length > 0) {
      log += ` ${JSON.stringify(meta)}`;
    }

    return log;
  })
);

// 控制台格式（开发环境）
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let log = `${timestamp} ${level}: ${message}`;

    // 开发环境下显示更详细的信息
    if (Object.keys(meta).length > 0) {
      if (meta.stack) {
        log += `\n${meta.stack}`;
      } else {
        log += ` ${JSON.stringify(meta, null, 2)}`;
      }
    }

    return log;
  })
);

// 创建传输器数组
const transports = [];

// 控制台输出
if (config.server.isDevelopment) {
  transports.push(
    new winston.transports.Console({
      format: consoleFormat,
      level: config.logging.level
    })
  );
} else {
  transports.push(
    new winston.transports.Console({
      format: logFormat,
      level: 'info'
    })
  );
}

// 文件输出
if (config.server.isProduction) {
  // 确保日志目录存在
  const fs = require('fs');
  const logDir = path.dirname(config.logging.file);
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  // 应用日志
  transports.push(
    new winston.transports.File({
      filename: config.logging.file,
      format: logFormat,
      level: config.logging.level,
      maxsize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      tailable: true
    })
  );

  // 错误日志单独文件
  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      format: logFormat,
      level: 'error',
      maxsize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      tailable: true
    })
  );
}

// 创建logger实例
const logger = winston.createLogger({
  level: config.logging.level,
  format: logFormat,
  transports,
  // 退出时不退出进程
  exitOnError: false
});

// 添加自定义方法
logger.request = (req, res, responseTime) => {
  const logData = {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    statusCode: res.statusCode,
    responseTime: `${responseTime}ms`,
    contentLength: res.get('Content-Length') || 0
  };

  if (req.user) {
    logData.userId = req.user.id;
  }

  if (res.statusCode >= 400) {
    logger.warn('HTTP Request', logData);
  } else {
    logger.info('HTTP Request', logData);
  }
};

logger.error = (message, error) => {
  if (error instanceof Error) {
    logger.error(message, {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
  } else {
    logger.error(message, { error });
  }
};

logger.game = (action, data) => {
  logger.info(`Game Action: ${action}`, {
    category: 'game',
    ...data
  });
};

logger.auth = (action, data) => {
  logger.info(`Auth Action: ${action}`, {
    category: 'auth',
    ...data
  });
};

logger.database = (action, data) => {
  logger.info(`Database Action: ${action}`, {
    category: 'database',
    ...data
  });
};

logger.performance = (operation, duration, data) => {
  logger.info(`Performance: ${operation}`, {
    category: 'performance',
    duration: `${duration}ms`,
    ...data
  });
};

// 在生产环境中添加未捕获异常处理
if (config.server.isProduction) {
  logger.exceptions.handle(
    new winston.transports.File({
      filename: path.join(path.dirname(config.logging.file), 'exceptions.log')
    })
  );

  logger.rejections.handle(
    new winston.transports.File({
      filename: path.join(path.dirname(config.logging.file), 'rejections.log')
    })
  );
}

module.exports = logger;