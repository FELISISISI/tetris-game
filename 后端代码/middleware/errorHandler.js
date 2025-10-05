/**
 * 错误处理中间件
 * 统一处理应用中的各种错误
 */

const logger = require('../utils/logger');
const config = require('../config/app');

/**
 * 404错误处理中间件
 */
const notFoundHandler = (req, res, next) => {
  logger.warn('404 - 路由不存在', {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  return res.notFound('请求的资源不存在');
};

/**
 * 全局错误处理中间件
 */
const globalErrorHandler = (error, req, res, next) => {
  // 设置默认错误信息
  let statusCode = 500;
  let message = '服务器内部错误';
  let errors = null;

  // 记录错误日志
  const errorInfo = {
    message: error.message,
    stack: error.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user ? req.user.id : null,
    timestamp: new Date().toISOString()
  };

  // 根据错误类型设置响应
  if (error.name === 'ValidationError') {
    // Joi验证错误
    statusCode = 400;
    message = '请求数据验证失败';
    errors = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
      value: detail.context.value
    }));

    logger.warn('数据验证错误', { ...errorInfo, errors });

  } else if (error.name === 'CastError') {
    // Mongoose类型转换错误
    statusCode = 400;
    message = '无效的ID格式';

    logger.warn('类型转换错误', { ...errorInfo, field: error.path, value: error.value });

  } else if (error.code === 11000) {
    // MongoDB重复键错误
    statusCode = 409;
    message = '数据已存在';

    const field = Object.keys(error.keyPattern)[0];
    const value = error.keyValue[field];
    errors = [{
      field,
      message: `${field} "${value}" 已存在`,
      value
    }];

    logger.warn('重复键错误', { ...errorInfo, field, value });

  } else if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    // MongoDB错误
    if (error.code === 11000) {
      statusCode = 409;
      message = '数据冲突';
    } else {
      statusCode = 500;
      message = '数据库操作失败';
    }

    logger.error('数据库错误', { ...errorInfo, mongoCode: error.code, mongoMessage: error.message });

  } else if (error.name === 'JsonWebTokenError') {
    // JWT错误
    statusCode = 401;
    message = '无效的认证令牌';

    logger.warn('JWT错误', { ...errorInfo, jwtError: error.message });

  } else if (error.name === 'TokenExpiredError') {
    // Token过期错误
    statusCode = 401;
    message = '认证令牌已过期';

    logger.warn('Token过期', { ...errorInfo, expiredAt: error.expiredAt });

  } else if (error.name === 'MulterError') {
    // 文件上传错误
    if (error.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = '文件大小超出限制';
    } else if (error.code === 'LIMIT_FILE_COUNT') {
      statusCode = 400;
      message = '文件数量超出限制';
    } else {
      statusCode = 400;
      message = '文件上传失败';
    }

    logger.warn('文件上传错误', { ...errorInfo, multerError: error.code });

  } else if (error.statusCode || error.status) {
    // 自定义状态码错误
    statusCode = error.statusCode || error.status;
    message = error.message || message;
    errors = error.errors || null;

    logger.warn('自定义错误', { ...errorInfo, customStatusCode: statusCode });

  } else if (error.type === 'entity.parse.failed') {
    // JSON解析错误
    statusCode = 400;
    message = '请求数据格式错误';

    logger.warn('JSON解析错误', { ...errorInfo });

  } else {
    // 未知错误
    statusCode = 500;
    message = config.server.isDevelopment ? error.message : '服务器内部错误';

    logger.error('未知错误', errorInfo);
  }

  // 构建错误响应
  const errorResponse = {
    code: statusCode,
    success: false,
    message,
    timestamp: new Date().toISOString()
  };

  // 开发环境下添加更多错误信息
  if (config.server.isDevelopment) {
    errorResponse.error = {
      name: error.name,
      message: error.message,
      stack: error.stack
    };
  }

  // 添加详细错误信息
  if (errors) {
    errorResponse.errors = errors;
  }

  // 添加请求ID（如果存在）
  if (req.requestId) {
    errorResponse.requestId = req.requestId;
  }

  // 发送错误响应
  res.status(statusCode).json(errorResponse);
};

/**
 * 异步错误捕获包装器
 * 包装异步路由处理函数，自动捕获异步错误
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * 自定义错误类
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, errors = null) {
    super(message, 400, errors);
    this.name = 'ValidationError';
  }
}

class NotFoundError extends AppError {
  constructor(resource = '资源') {
    super(`${resource}不存在`, 404);
    this.name = 'NotFoundError';
  }
}

class UnauthorizedError extends AppError {
  constructor(message = '未授权访问') {
    super(message, 401);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = '权限不足') {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

class ConflictError extends AppError {
  constructor(message = '资源冲突', errors = null) {
    super(message, 409, errors);
    this.name = 'ConflictError';
  }
}

/**
 * 错误恢复中间件
 * 在某些情况下尝试恢复错误状态
 */
const recoveryHandler = (error, req, res, next) => {
  // 数据库连接错误恢复
  if (error.name === 'MongoNetworkError' || error.name === 'MongoTimeoutError') {
    logger.warn('数据库连接错误，尝试重新连接', { error: error.message });

    // 这里可以添加数据库重连逻辑
    // 然后重试请求或返回友好的错误信息
  }

  // 限流错误恢复
  if (error.status === 429) {
    logger.warn('请求频率限制', { ip: req.ip, userAgent: req.get('User-Agent') });

    // 可以添加基于IP的限制提升逻辑
  }

  next(error);
};

/**
 * 进程错误处理
 */
const setupProcessErrorHandlers = () => {
  // 未捕获的异常
  process.on('uncaughtException', (error) => {
    logger.error('未捕获的异常', {
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });

    // 优雅关闭
    if (config.server.isProduction) {
      process.exit(1);
    }
  });

  // 未处理的Promise拒绝
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('未处理的Promise拒绝', {
      reason: reason,
      promise: promise,
      timestamp: new Date().toISOString()
    });

    if (config.server.isProduction) {
      process.exit(1);
    }
  });

  // SIGTERM信号处理（Docker等环境）
  process.on('SIGTERM', () => {
    logger.info('收到SIGTERM信号，开始优雅关闭...');

    // 执行清理操作
    // 关闭数据库连接等
    process.exit(0);
  });

  // SIGINT信号处理（Ctrl+C）
  process.on('SIGINT', () => {
    logger.info('收到SIGINT信号，开始优雅关闭...');

    // 执行清理操作
    // 关闭数据库连接等
    process.exit(0);
  });
};

/**
 * 性能监控中间件
 */
const performanceMonitor = (req, res, next) => {
  const startTime = Date.now();

  // 监听响应结束事件
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const route = req.route ? req.route.path : req.originalUrl;

    // 记录慢请求
    if (duration > 1000) {
      logger.warn('慢请求检测', {
        method: req.method,
        route,
        duration: `${duration}ms`,
        statusCode: res.statusCode,
        ip: req.ip
      });
    }

    // 记录性能数据
    logger.performance(route, duration, {
      method: req.method,
      statusCode: res.statusCode,
      userAgent: req.get('User-Agent')
    });
  });

  next();
};

module.exports = {
  notFoundHandler,
  globalErrorHandler,
  asyncHandler,
  recoveryHandler,
  performanceMonitor,
  setupProcessErrorHandlers,

  // 自定义错误类
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError
};