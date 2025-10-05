/**
 * 认证中间件
 * 处理JWT token验证和用户认证
 */

const jwt = require('jsonwebtoken');
const config = require('../config/app');
const Player = require('../models/Player');
const logger = require('../utils/logger');
const { unauthorized, forbidden } = require('../utils/response');

/**
 * JWT验证中间件
 * @param {boolean} required - 是否必须认证 (默认true)
 * @param {Array} roles - 允许的角色列表 (可选)
 */
const authenticate = (required = true, roles = []) => {
  return async (req, res, next) => {
    try {
      // 获取token
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.substring(7)
        : null;

      // 如果没有token
      if (!token) {
        if (required) {
          return res.unauthorized('缺少认证令牌');
        }
        return next(); // 可选认证，继续执行
      }

      // 验证token
      let decoded;
      try {
        decoded = jwt.verify(token, config.jwt.secret, {
          issuer: config.jwt.issuer,
          audience: config.jwt.audience
        });
      } catch (jwtError) {
        logger.auth('Token验证失败', { error: jwtError.message, token: token.substring(0, 20) + '...' });

        if (required) {
          if (jwtError.name === 'TokenExpiredError') {
            return res.unauthorized('认证令牌已过期');
          } else if (jwtError.name === 'JsonWebTokenError') {
            return res.unauthorized('无效的认证令牌');
          } else {
            return res.unauthorized('认证令牌验证失败');
          }
        }
        return next();
      }

      // 验证token类型
      if (decoded.type !== 'auth') {
        logger.auth('Token类型错误', { type: decoded.type });
        if (required) {
          return res.unauthorized('无效的令牌类型');
        }
        return next();
      }

      // 查找用户
      const player = await Player.findById(decoded.id).select('+password');
      if (!player) {
        logger.auth('用户不存在', { userId: decoded.id });
        if (required) {
          return res.unauthorized('用户不存在');
        }
        return next();
      }

      // 检查用户状态
      if (!player.isActive) {
        logger.auth('用户账户已被禁用', { userId: player._id, username: player.username });
        if (required) {
          return res.forbidden('用户账户已被禁用');
        }
        return next();
      }

      // 角色验证
      if (roles.length > 0 && !roles.includes(player.role)) {
        logger.auth('用户权限不足', {
          userId: player._id,
          username: player.username,
          userRole: player.role,
          requiredRoles: roles
        });
        return res.forbidden('权限不足');
      }

      // 将用户信息添加到请求对象
      req.user = {
        id: player._id,
        username: player.username,
        email: player.email,
        isGuest: player.isGuest,
        role: player.role,
        stats: player.stats
      };

      // 记录认证日志
      logger.auth('用户认证成功', {
        userId: player._id,
        username: player.username,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      next();
    } catch (error) {
      logger.error('认证中间件错误', error);
      return res.internalServerError('认证服务异常');
    }
  };
};

/**
 * 可选认证中间件
 */
const optionalAuth = () => authenticate(false);

/**
 * 必须认证中间件
 */
const requiredAuth = () => authenticate(true);

/**
 * 管理员认证中间件
 */
const adminAuth = () => authenticate(true, ['admin']);

/**
 * 刷新Token验证中间件
 */
const refreshTokenAuth = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.unauthorized('缺少刷新令牌');
    }

    // 验证刷新token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.secret, {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience
      });
    } catch (jwtError) {
      logger.auth('刷新Token验证失败', { error: jwtError.message });
      return res.unauthorized('无效的刷新令牌');
    }

    // 验证token类型
    if (decoded.type !== 'refresh') {
      return res.unauthorized('无效的令牌类型');
    }

    // 查找用户
    const player = await Player.findById(decoded.id);
    if (!player || !player.isActive) {
      return res.unauthorized('用户不存在或已被禁用');
    }

    // 生成新的token
    const newAuthToken = player.generateAuthToken();
    const newRefreshToken = player.generateRefreshToken();

    logger.auth('Token刷新成功', {
      userId: player._id,
      username: player.username
    });

    res.success({
      token: newAuthToken,
      refreshToken: newRefreshToken,
      expiresIn: config.jwt.expiresIn
    }, 'Token刷新成功');
  } catch (error) {
    logger.error('刷新Token中间件错误', error);
    return res.internalServerError('Token刷新服务异常');
  }
};

/**
 * 游客认证中间件
 * 为匿名用户创建临时会话
 */
const guestAuth = async (req, res, next) => {
  try {
    // 如果已经有用户信息，直接通过
    if (req.user) {
      return next();
    }

    // 创建游客会话
    const guestId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const guestName = `匿名玩家${Math.floor(Math.random() * 10000)}`;

    req.user = {
      id: guestId,
      username: guestName,
      isGuest: true,
      role: 'guest'
    };

    logger.auth('游客会话创建', {
      guestId,
      guestName,
      ip: req.ip
    });

    next();
  } catch (error) {
    logger.error('游客认证中间件错误', error);
    return res.internalServerError('游客认证服务异常');
  }
};

/**
 * API密钥认证中间件 (用于第三方服务)
 */
const apiKeyAuth = (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];
    const validApiKeys = process.env.API_KEYS ? process.env.API_KEYS.split(',') : [];

    if (!apiKey || !validApiKeys.includes(apiKey)) {
      logger.auth('API密钥认证失败', {
        apiKey: apiKey ? apiKey.substring(0, 10) + '...' : 'null',
        ip: req.ip
      });
      return res.unauthorized('无效的API密钥');
    }

    req.apiKey = apiKey;
    next();
  } catch (error) {
    logger.error('API密钥认证中间件错误', error);
    return res.internalServerError('API密钥认证服务异常');
  }
};

/**
 * 会话验证中间件
 * 验证游戏会话的有效性
 */
const sessionAuth = async (req, res, next) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.badRequest('缺少游戏会话ID');
    }

    const Game = require('../models/Game');
    const game = await Game.findOne({ sessionId });

    if (!game) {
      return res.notFound('游戏会话不存在');
    }

    // 验证会话所有权
    if (req.user && !req.user.isGuest && game.playerId) {
      if (game.playerId.toString() !== req.user.id) {
        return res.forbidden('无权访问此游戏会话');
      }
    }

    req.gameSession = game;
    next();
  } catch (error) {
    logger.error('会话验证中间件错误', error);
    return res.internalServerError('会话验证服务异常');
  }
};

/**
 * 权限检查中间件
 * @param {string|Array} permissions - 需要的权限
 */
const requirePermissions = (permissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.unauthorized('需要登录');
    }

    const userPermissions = req.user.permissions || [];
    const requiredPermissions = Array.isArray(permissions) ? permissions : [permissions];

    const hasPermission = requiredPermissions.some(permission =>
      userPermissions.includes(permission) || userPermissions.includes('*')
    );

    if (!hasPermission) {
      logger.auth('权限不足', {
        userId: req.user.id,
        username: req.user.username,
        requiredPermissions,
        userPermissions
      });
      return res.forbidden('权限不足');
    }

    next();
  };
};

/**
 * 资源所有权验证中间件
 * @param {string} resourceField - 资源中用户ID字段名
 * @param {string} userIdField - 请求中用户ID字段名 (默认'user.id')
 */
const requireOwnership = (resourceField = 'playerId', userIdField = 'user.id') => {
  return (req, res, next) => {
    try {
      const resource = req.resource;
      const userId = userIdField.split('.').reduce((obj, key) => obj && obj[key], req);

      if (!resource || !userId) {
        return res.badRequest('资源或用户信息缺失');
      }

      const resourceUserId = resource[resourceField];

      // 管理员可以访问所有资源
      if (req.user.role === 'admin') {
        return next();
      }

      // 检查所有权
      if (resourceUserId && resourceUserId.toString() !== userId) {
        logger.auth('资源所有权验证失败', {
          userId,
          resourceUserId,
          resourceId: resource._id
        });
        return res.forbidden('无权访问此资源');
      }

      next();
    } catch (error) {
      logger.error('所有权验证中间件错误', error);
      return res.internalServerError('所有权验证服务异常');
    }
  };
};

module.exports = {
  authenticate,
  requiredAuth,
  optionalAuth,
  adminAuth,
  refreshTokenAuth,
  guestAuth,
  apiKeyAuth,
  sessionAuth,
  requirePermissions,
  requireOwnership
};