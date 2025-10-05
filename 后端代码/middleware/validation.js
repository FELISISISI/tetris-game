/**
 * 数据验证中间件
 * 使用Joi进行请求数据验证
 */

const Joi = require('joi');
const config = require('../config/app');
const { badRequest } = require('../utils/response');

/**
 * 创建验证中间件
 * @param {Object} schema - Joi验证模式
 * @param {string} source - 验证数据源 ('body', 'query', 'params')
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false, // 返回所有验证错误
      allowUnknown: false, // 不允许未知字段
      stripUnknown: true // 移除未知字段
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context.value
      }));

      return res.badRequest('请求数据验证失败', errors);
    }

    // 将验证后的数据替换原始数据
    req[source] = value;
    next();
  };
};

// 通用验证规则
const commonRules = {
  objectId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/, '有效的ObjectId'),
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(20)
    .required()
    .messages({
      'string.alphanum': '用户名只能包含字母和数字',
      'string.min': '用户名至少需要3个字符',
      'string.max': '用户名最多20个字符',
      'any.required': '用户名是必填字段'
    }),
  email: Joi.string()
    .email()
    .optional()
    .messages({
      'string.email': '请输入有效的邮箱地址'
    }),
  password: Joi.string()
    .min(6)
    .max(50)
    .pattern(/^(?=.*[A-Za-z])(?=.*\d)/, '密码必须包含至少一个字母和一个数字')
    .required()
    .messages({
      'string.min': '密码至少需要6个字符',
      'string.max': '密码最多50个字符',
      'string.pattern.name': '密码必须包含至少一个字母和一个数字',
      'any.required': '密码是必填字段'
    }),
  gameMode: Joi.string()
    .valid(...config.game.gameModes)
    .default('classic'),
  score: Joi.number()
    .integer()
    .min(0)
    .max(config.game.maxScore)
    .required(),
  level: Joi.number()
    .integer()
    .min(1)
    .max(config.game.maxLevel)
    .default(1),
  lines: Joi.number()
    .integer()
    .min(0)
    .max(config.game.maxLines)
    .default(0),
  playTime: Joi.number()
    .integer()
    .min(0)
    .max(config.game.maxPlayTime)
    .required(),
  sessionId: Joi.string()
    .pattern(/^[a-zA-Z0-9_-]+$/, '有效的会话ID')
    .required(),
  playerName: Joi.string()
    .trim()
    .min(1)
    .max(50)
    .required(),
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(10),
  offset: Joi.number()
    .integer()
    .min(0)
    .default(0),
  timeRange: Joi.string()
    .valid('today', 'week', 'month', 'all')
    .default('all')
};

// 玩家相关验证模式
const playerSchemas = {
  register: Joi.object({
    username: commonRules.username,
    email: commonRules.email,
    password: commonRules.password
  }),

  login: Joi.object({
    username: Joi.string().required().messages({
      'any.required': '用户名或邮箱是必填字段'
    }),
    password: Joi.string().required().messages({
      'any.required': '密码是必填字段'
    })
  }),

  updateProfile: Joi.object({
    username: commonRules.username.optional(),
    email: commonRules.email,
    avatar: Joi.string().uri().optional().allow('').messages({
      'string.uri': '头像必须是有效的URL'
    }),
    preferences: Joi.object({
      soundEnabled: Joi.boolean().default(true),
      musicEnabled: Joi.boolean().default(true),
      difficulty: Joi.string().valid('easy', 'normal', 'hard').default('normal'),
      theme: Joi.string().valid('classic', 'modern', 'dark').default('classic'),
      controls: Joi.object({
        moveLeft: Joi.string().default('ArrowLeft'),
        moveRight: Joi.string().default('ArrowRight'),
        rotate: Joi.string().default('ArrowUp'),
        softDrop: Joi.string().default('ArrowDown'),
        hardDrop: Joi.string().default(' '),
        pause: Joi.string().default('p')
      }).optional()
    }).optional()
  }).min(1),

  changePassword: Joi.object({
    currentPassword: Joi.string().required().messages({
      'any.required': '当前密码是必填字段'
    }),
    newPassword: commonRules.password.label('新密码'),
    confirmPassword: Joi.string()
      .valid(Joi.ref('newPassword'))
      .required()
      .messages({
        'any.only': '确认密码必须与新密码匹配',
        'any.required': '确认密码是必填字段'
      })
  })
};

// 游戏相关验证模式
const gameSchemas = {
  startGame: Joi.object({
    playerId: commonRules.objectId.optional(),
    gameMode: commonRules.gameMode,
    playerName: commonRules.playerName
  }),

  endGame: Joi.object({
    sessionId: commonRules.sessionId,
    score: commonRules.score,
    level: commonRules.level,
    lines: commonRules.lines,
    playTime: commonRules.playTime,
    isCompleted: Joi.boolean().default(true),
    details: Joi.object({
      piecesPlaced: Joi.number().integer().min(0).default(0),
      piecesByType: Joi.object({
        I: Joi.number().integer().min(0).default(0),
        O: Joi.number().integer().min(0).default(0),
        T: Joi.number().integer().min(0).default(0),
        S: Joi.number().integer().min(0).default(0),
        Z: Joi.number().integer().min(0).default(0),
        J: Joi.number().integer().min(0).default(0),
        L: Joi.number().integer().min(0).default(0)
      }).optional(),
      lineClears: Joi.object({
        single: Joi.number().integer().min(0).default(0),
        double: Joi.number().integer().min(0).default(0),
        triple: Joi.number().integer().min(0).default(0),
        tetris: Joi.number().integer().min(0).default(0)
      }).optional(),
      maxCombo: Joi.number().integer().min(0).default(0),
      actions: Joi.object({
        moves: Joi.number().integer().min(0).default(0),
        rotations: Joi.number().integer().min(0).default(0),
        softDrops: Joi.number().integer().min(0).default(0),
        hardDrops: Joi.number().integer().min(0).default(0)
      }).optional()
    }).optional()
  }),

  updateGameDetails: Joi.object({
    sessionId: commonRules.sessionId,
    details: Joi.object({
      piecesPlaced: Joi.number().integer().min(0),
      piecesByType: Joi.object({
        I: Joi.number().integer().min(0),
        O: Joi.number().integer().min(0),
        T: Joi.number().integer().min(0),
        S: Joi.number().integer().min(0),
        Z: Joi.number().integer().min(0),
        J: Joi.number().integer().min(0),
        L: Joi.number().integer().min(0)
      }),
      lineClears: Joi.object({
        single: Joi.number().integer().min(0),
        double: Joi.number().integer().min(0),
        triple: Joi.number().integer().min(0),
        tetris: Joi.number().integer().min(0)
      }),
      maxCombo: Joi.number().integer().min(0),
      actions: Joi.object({
        moves: Joi.number().integer().min(0),
        rotations: Joi.number().integer().min(0),
        softDrops: Joi.number().integer().min(0),
        hardDrops: Joi.number().integer().min(0)
      })
    }).required()
  })
};

// 排行榜相关验证模式
const leaderboardSchemas = {
  getLeaderboard: Joi.object({
    gameMode: commonRules.gameMode,
    limit: commonRules.limit,
    offset: commonRules.offset,
    timeRange: commonRules.timeRange,
    includeAnonymous: Joi.boolean().default(true),
    playerId: commonRules.objectId.optional()
  }),

  getPlayerRank: Joi.object({
    playerId: commonRules.objectId.required()
  })
};

// 查询参数验证模式
const querySchemas = {
  pagination: Joi.object({
    page: commonRules.page,
    limit: commonRules.limit,
    offset: commonRules.offset
  }),

  gameStats: Joi.object({
    gameMode: commonRules.gameMode.optional(),
    timeRange: commonRules.timeRange,
    playerId: commonRules.objectId.optional()
  }),

  settings: Joi.object({
    category: Joi.string().optional(),
    isPublic: Joi.boolean().default(true)
  })
};

// 路径参数验证模式
const paramSchemas = {
  playerId: Joi.object({
    playerId: commonRules.objectId.required()
  }),

  gameId: Joi.object({
    gameId: commonRules.objectId.required()
  }),

  settingKey: Joi.object({
    settingKey: Joi.string().required()
  })
};

// 设置相关验证模式
const settingSchemas = {
  updateSetting: Joi.object({
    settingValue: Joi.alternatives().try(
      Joi.string(),
      Joi.number(),
      Joi.boolean(),
      Joi.object(),
      Joi.array()
    ).required(),
    description: Joi.string().optional()
  })
};

// 导出验证中间件
module.exports = {
  validate,

  // 玩家验证
  validatePlayerRegister: validate(playerSchemas.register),
  validatePlayerLogin: validate(playerSchemas.login),
  validateUpdateProfile: validate(playerSchemas.updateProfile),
  validateChangePassword: validate(playerSchemas.changePassword),

  // 游戏验证
  validateStartGame: validate(gameSchemas.startGame),
  validateEndGame: validate(gameSchemas.endGame),
  validateUpdateGameDetails: validate(gameSchemas.updateGameDetails),

  // 排行榜验证
  validateGetLeaderboard: validate(leaderboardSchemas.getLeaderboard, 'query'),
  validateGetPlayerRank: validate(leaderboardSchemas.getPlayerRank, 'query'),

  // 查询验证
  validatePagination: validate(querySchemas.pagination, 'query'),
  validateGameStats: validate(querySchemas.gameStats, 'query'),
  validateSettings: validate(querySchemas.settings, 'query'),

  // 参数验证
  validatePlayerId: validate(paramSchemas.playerId, 'params'),
  validateGameId: validate(paramSchemas.gameId, 'params'),
  validateSettingKey: validate(paramSchemas.settingKey, 'params'),

  // 设置验证
  validateUpdateSetting: validate(settingSchemas.updateSetting),

  // 原始模式导出，用于自定义验证
  schemas: {
    player: playerSchemas,
    game: gameSchemas,
    leaderboard: leaderboardSchemas,
    query: querySchemas,
    params: paramSchemas,
    setting: settingSchemas
  },
  rules: commonRules
};