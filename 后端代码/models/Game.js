/**
 * 游戏记录数据模型
 */

const mongoose = require('mongoose');
const config = require('../config/app');

const gameSchema = new mongoose.Schema({
  playerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Player',
    default: null // 允许匿名游戏
  },
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  playerName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  score: {
    type: Number,
    required: true,
    min: 0,
    max: config.game.maxScore
  },
  level: {
    type: Number,
    required: true,
    min: 1,
    max: config.game.maxLevel,
    default: 1
  },
  lines: {
    type: Number,
    required: true,
    min: 0,
    max: config.game.maxLines,
    default: 0
  },
  playTime: {
    type: Number,
    required: true,
    min: 0,
    max: config.game.maxPlayTime,
    default: 0 // 游戏时长（秒）
  },
  gameMode: {
    type: String,
    required: true,
    enum: config.game.gameModes,
    default: 'classic',
    index: true
  },
  startTime: {
    type: Date,
    required: true,
    default: Date.now
  },
  endTime: {
    type: Date,
    default: null
  },
  ipAddress: {
    type: String,
    default: null
  },
  userAgent: {
    type: String,
    default: null
  },
  isCompleted: {
    type: Boolean,
    default: false // 游戏是否正常结束（非异常退出）
  },
  // 游戏详细数据
  details: {
    piecesPlaced: {
      type: Number,
      default: 0,
      min: 0
    },
    piecesByType: {
      I: { type: Number, default: 0 },
      O: { type: Number, default: 0 },
      T: { type: Number, default: 0 },
      S: { type: Number, default: 0 },
      Z: { type: Number, default: 0 },
      J: { type: Number, default: 0 },
      L: { type: Number, default: 0 }
    },
    lineClears: {
      single: { type: Number, default: 0 },
      double: { type: Number, default: 0 },
      triple: { type: Number, default: 0 },
      tetris: { type: Number, default: 0 }
    },
    maxCombo: {
      type: Number,
      default: 0,
      min: 0
    },
    actions: {
      moves: { type: Number, default: 0 },
      rotations: { type: Number, default: 0 },
      softDrops: { type: Number, default: 0 },
      hardDrops: { type: Number, default: 0 }
    },
    efficiency: {
      // 效率指标
      linesPerMinute: { type: Number, default: 0 },
      piecesPerMinute: { type: Number, default: 0 },
      scorePerMinute: { type: Number, default: 0 },
      survivalRate: { type: Number, default: 0 } // 生存率（实际游戏时间/总时间）
    }
  },
  // 游戏设置快照
  settings: {
    difficulty: {
      type: String,
      enum: ['easy', 'normal', 'hard'],
      default: 'normal'
    },
    startLevel: {
      type: Number,
      default: 1,
      min: 1,
      max: 15
    },
    rotationSystem: {
      type: String,
      enum: ['srs', 'dtcs', 'nrs'],
      default: 'srs'
    },
    holdEnabled: {
      type: Boolean,
      default: true
    },
    nextPieces: {
      type: Number,
      default: 3,
      min: 1,
      max: 6
    }
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// 索引
gameSchema.index({ playerId: 1, score: -1 });
gameSchema.index({ gameMode: 1, score: -1 });
gameSchema.index({ createdAt: -1 });
gameSchema.index({ sessionId: 1 }, { unique: true });
gameSchema.index({ playerName: 1, score: -1 });
gameSchema.index({ gameMode: 1, createdAt: -1 });
gameSchema.index({ isCompleted: 1, score: -1 });

// 计算游戏效率指标中间件
gameSchema.pre('save', function(next) {
  if (this.endTime && this.startTime) {
    const playTimeMinutes = this.playTime / 60;

    if (playTimeMinutes > 0) {
      // 计算效率指标
      this.details.efficiency.linesPerMinute = this.lines / playTimeMinutes;
      this.details.efficiency.piecesPerMinute = this.details.piecesPlaced / playTimeMinutes;
      this.details.efficiency.scorePerMinute = this.score / playTimeMinutes;

      // 生存率（实际游戏时间/总时间）
      const totalTime = (this.endTime - this.startTime) / 1000 / 60; // 转换为分钟
      this.details.efficiency.survivalRate = Math.min(1, playTimeMinutes / totalTime);
    }
  }
  next();
});

// 实例方法：结束游戏
gameSchema.methods.endGame = function(endData) {
  const { score, level, lines, isCompleted = true } = endData;

  this.score = score;
  this.level = level;
  this.lines = lines;
  this.endTime = new Date();
  this.isCompleted = isCompleted;

  // 计算实际游戏时长
  if (this.startTime) {
    this.playTime = Math.floor((this.endTime - this.startTime) / 1000);
  }

  return this.save();
};

// 实例方法：更新游戏详情
gameSchema.methods.updateDetails = function(details) {
  Object.assign(this.details, details);
  return this.save();
};

// 实例方法：添加方块统计
gameSchema.methods.addPiece = function(pieceType) {
  if (this.details.piecesByType[pieceType] !== undefined) {
    this.details.piecesByType[pieceType]++;
    this.details.piecesPlaced++;
  }
  return this.save();
};

// 实例方法：添加消除行统计
gameSchema.methods.addLineClear = function(lines) {
  switch(lines) {
    case 1:
      this.details.lineClears.single++;
      break;
    case 2:
      this.details.lineClears.double++;
      break;
    case 3:
      this.details.lineClears.triple++;
      break;
    case 4:
      this.details.lineClears.tetris++;
      break;
  }
  return this.save();
};

// 实例方法：更新操作统计
gameSchema.methods.updateActions = function(actions) {
  Object.keys(actions).forEach(key => {
    if (this.details.actions[key] !== undefined) {
      this.details.actions[key] += actions[key];
    }
  });
  return this.save();
};

// 静态方法：获取排行榜
gameSchema.statics.getLeaderboard = function(options = {}) {
  const {
    gameMode = 'classic',
    limit = 10,
    offset = 0,
    timeRange = 'all',
    includeGuests = true
  } = options;

  // 构建查询条件
  const query = {
    gameMode,
    isCompleted: true,
    score: { $gt: 0 }
  };

  // 时间范围过滤
  if (timeRange !== 'all') {
    const now = new Date();
    let startDate;

    switch(timeRange) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
    }

    if (startDate) {
      query.createdAt = { $gte: startDate };
    }
  }

  // 如果不包含游客，过滤掉没有playerId的记录
  if (!includeGuests) {
    query.playerId = { $ne: null };
  }

  return this.find(query)
    .sort({ score: -1, createdAt: -1 })
    .skip(offset)
    .limit(limit)
    .populate('playerId', 'username avatar')
    .lean();
};

// 静态方法：获取玩家最佳成绩
gameSchema.statics.getPlayerBestScores = function(playerId, limit = 5) {
  return this.find({
    playerId: playerId,
    isCompleted: true
  })
  .sort({ score: -1 })
  .limit(limit)
  .select('score level lines playTime gameMode createdAt')
  .lean();
};

// 静态方法：获取游戏统计
gameSchema.statics.getGameStats = function(options = {}) {
  const { gameMode = null, timeRange = 'all' } = options;

  const matchStage = { isCompleted: true };

  if (gameMode) {
    matchStage.gameMode = gameMode;
  }

  if (timeRange !== 'all') {
    const now = new Date();
    let startDate;

    switch(timeRange) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
    }

    if (startDate) {
      matchStage.createdAt = { $gte: startDate };
    }
  }

  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalGames: { $sum: 1 },
        totalPlayers: { $addToSet: '$playerId' },
        averageScore: { $avg: '$score' },
        highestScore: { $max: '$score' },
        totalPlayTime: { $sum: '$playTime' },
        averagePlayTime: { $avg: '$playTime' },
        totalLines: { $sum: '$lines' },
        averageLines: { $avg: '$lines' }
      }
    },
    {
      $project: {
        _id: 0,
        totalGames: 1,
        totalPlayers: { $size: '$totalPlayers' },
        averageScore: { $round: ['$averageScore', 0] },
        highestScore: 1,
        totalPlayTime: 1,
        averagePlayTime: { $round: ['$averagePlayTime', 0] },
        totalLines: 1,
        averageLines: { $round: ['$averageLines', 0] }
      }
    }
  ]);
};

// 静态方法：获取模式统计
gameSchema.statics.getStatsByMode = function() {
  return this.aggregate([
    { $match: { isCompleted: true } },
    {
      $group: {
        _id: '$gameMode',
        games: { $sum: 1 },
        avgScore: { $avg: '$score' },
        highestScore: { $max: '$score' },
        totalPlayTime: { $sum: '$playTime' },
        avgPlayTime: { $avg: '$playTime' }
      }
    },
    {
      $project: {
        mode: '$_id',
        games: 1,
        avgScore: { $round: ['$avgScore', 0] },
        highestScore: 1,
        totalPlayTime: 1,
        avgPlayTime: { $round: ['$avgPlayTime', 0] },
        _id: 0
      }
    },
    { $sort: { games: -1 } }
  ]);
};

// 静态方法：清理过期游戏记录
gameSchema.statics.cleanupOldGames = function(daysOld = 90) {
  const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
    playerId: null // 只清理匿名游戏记录
  });
};

// 虚拟字段：游戏时长（分钟）
gameSchema.virtual('playTimeMinutes').get(function() {
  return Math.floor(this.playTime / 60);
});

// 虚拟字段：游戏评分
gameSchema.virtual('rating').get(function() {
  // 基于分数、等级、消除行数的综合评分
  const scoreWeight = 0.6;
  const levelWeight = 0.2;
  const linesWeight = 0.2;

  const normalizedScore = Math.min(this.score / 100000, 1); // 标准化到0-1
  const normalizedLevel = Math.min(this.level / 20, 1);
  const normalizedLines = Math.min(this.lines / 200, 1);

  return Math.round(
    (normalizedScore * scoreWeight +
     normalizedLevel * levelWeight +
     normalizedLines * linesWeight) * 100
  );
});

// 虚拟字段：游戏等级评定
gameSchema.virtual('grade').get(function() {
  if (this.score < 1000) return 'C';
  if (this.score < 5000) return 'B';
  if (this.score < 10000) return 'A';
  if (this.score < 50000) return 'S';
  return 'SS';
});

const Game = mongoose.model('Game', gameSchema);

module.exports = Game;