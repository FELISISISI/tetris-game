/**
 * 统一响应格式工具
 * 标准化API响应格式
 */

/**
 * 成功响应
 * @param {*} data - 响应数据
 * @param {string} message - 响应消息
 * @param {number} code - 状态码 (默认200)
 */
const success = (data = null, message = '操作成功', code = 200) => {
  return {
    code,
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
};

/**
 * 创建成功响应 (201)
 * @param {*} data - 创建的数据
 * @param {string} message - 响应消息
 */
const created = (data = null, message = '创建成功') => {
  return success(data, message, 201);
};

/**
 * 无内容响应 (204)
 * @param {string} message - 响应消息
 */
const noContent = (message = '操作成功') => {
  return {
    code: 204,
    success: true,
    message,
    data: null,
    timestamp: new Date().toISOString()
  };
};

/**
 * 错误响应
 * @param {string} message - 错误消息
 * @param {number} code - 错误码
 * @param {*} errors - 详细错误信息
 */
const error = (message = '操作失败', code = 400, errors = null) => {
  return {
    code,
    success: false,
    message,
    errors,
    timestamp: new Date().toISOString()
  };
};

/**
 * 参数验证错误 (400)
 * @param {string} message - 错误消息
 * @param {*} errors - 验证错误详情
 */
const badRequest = (message = '请求参数错误', errors = null) => {
  return error(message, 400, errors);
};

/**
 * 未授权错误 (401)
 * @param {string} message - 错误消息
 */
const unauthorized = (message = '未授权访问') => {
  return error(message, 401);
};

/**
 * 权限不足错误 (403)
 * @param {string} message - 错误消息
 */
const forbidden = (message = '权限不足') => {
  return error(message, 403);
};

/**
 * 资源不存在错误 (404)
 * @param {string} message - 错误消息
 */
const notFound = (message = '资源不存在') => {
  return error(message, 404);
};

/**
 * 资源冲突错误 (409)
 * @param {string} message - 错误消息
 * @param {*} errors - 冲突详情
 */
const conflict = (message = '资源冲突', errors = null) => {
  return error(message, 409, errors);
};

/**
 * 请求频率限制错误 (429)
 * @param {string} message - 错误消息
 */
const tooManyRequests = (message = '请求过于频繁，请稍后再试') => {
  return error(message, 429);
};

/**
 * 服务器内部错误 (500)
 * @param {string} message - 错误消息
 * @param {*} errors - 错误详情
 */
const internalServerError = (message = '服务器内部错误', errors = null) => {
  return error(message, 500, errors);
};

/**
 * 分页响应
 * @param {Array} data - 数据列表
 * @param {Object} pagination - 分页信息
 * @param {string} message - 响应消息
 */
const paginated = (data = [], pagination = {}, message = '获取成功') => {
  return {
    code: 200,
    success: true,
    message,
    data,
    pagination: {
      page: pagination.page || 1,
      limit: pagination.limit || 10,
      total: pagination.total || 0,
      totalPages: pagination.totalPages || 0,
      hasNext: pagination.hasNext || false,
      hasPrev: pagination.hasPrev || false
    },
    timestamp: new Date().toISOString()
  };
};

/**
 * 游戏响应格式
 */
const game = {
  // 游戏开始响应
  gameStarted: (sessionId, startTime) => {
    return success({
      sessionId,
      startTime
    }, '游戏开始');
  },

  // 游戏结束响应
  gameEnded: (gameId, rank, isNewRecord = false) => {
    return success({
      gameId,
      rank,
      isNewRecord
    }, '游戏记录保存成功');
  },

  // 排行榜响应
  leaderboard: (leaderboard = [], total = 0, playerRank = null) => {
    const data = {
      total,
      leaderboard,
      playerRank
    };
    return success(data, '获取排行榜成功');
  },

  // 统计数据响应
  stats: (stats = {}) => {
    return success(stats, '获取统计数据成功');
  }
};

/**
 * 玩家相关响应
 */
const player = {
  // 注册成功
  registered: (playerId, username, token) => {
    return success({
      playerId,
      username,
      token
    }, '注册成功');
  },

  // 登录成功
  loggedIn: (playerId, username, token) => {
    return success({
      playerId,
      username,
      token
    }, '登录成功');
  },

  // 玩家信息
  profile: (profile) => {
    return success(profile, '获取玩家信息成功');
  }
};

/**
 * Express 响应中间件
 */
const sendResponse = (req, res, next) => {
  // 添加响应方法
  res.success = (data, message) => {
    res.json(success(data, message));
  };

  res.created = (data, message) => {
    res.status(201).json(created(data, message));
  };

  res.noContent = (message) => {
    res.status(204).json(noContent(message));
  };

  res.error = (message, code, errors) => {
    res.status(code || 400).json(error(message, code, errors));
  };

  res.badRequest = (message, errors) => {
    res.status(400).json(badRequest(message, errors));
  };

  res.unauthorized = (message) => {
    res.status(401).json(unauthorized(message));
  };

  res.forbidden = (message) => {
    res.status(403).json(forbidden(message));
  };

  res.notFound = (message) => {
    res.status(404).json(notFound(message));
  };

  res.conflict = (message, errors) => {
    res.status(409).json(conflict(message, errors));
  };

  res.tooManyRequests = (message) => {
    res.status(429).json(tooManyRequests(message));
  };

  res.internalServerError = (message, errors) => {
    res.status(500).json(internalServerError(message, errors));
  };

  res.paginated = (data, pagination, message) => {
    res.json(paginated(data, pagination, message));
  };

  // 游戏相关响应
  res.gameStarted = (sessionId, startTime) => {
    res.json(game.gameStarted(sessionId, startTime));
  };

  res.gameEnded = (gameId, rank, isNewRecord) => {
    res.json(game.gameEnded(gameId, rank, isNewRecord));
  };

  res.leaderboard = (leaderboard, total, playerRank) => {
    res.json(game.leaderboard(leaderboard, total, playerRank));
  };

  res.stats = (stats) => {
    res.json(game.stats(stats));
  };

  // 玩家相关响应
  res.registered = (playerId, username, token) => {
    res.json(player.registered(playerId, username, token));
  };

  res.loggedIn = (playerId, username, token) => {
    res.json(player.loggedIn(playerId, username, token));
  };

  res.profile = (profile) => {
    res.json(player.profile(profile));
  };

  next();
};

module.exports = {
  // 基础响应函数
  success,
  created,
  noContent,
  error,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  tooManyRequests,
  internalServerError,
  paginated,

  // 专用响应
  game,
  player,

  // 中间件
  sendResponse
};