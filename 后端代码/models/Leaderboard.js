/**
 * 排行榜数据模型
 */

const mongoose = require('mongoose');
const config = require('../config/app');

const leaderboardSchema = new mongoose.Schema({
  gameId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Game',
    required: true,
    unique: true
  },
  playerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Player',
    default: null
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
    max: config.game.maxLevel
  },
  lines: {
    type: Number,
    required: true,
    min: 0,
    max: config.game.maxLines
  },
  playTime: {
    type: Number,
    required: true,
    min: 0
  },
  gameMode: {
    type: String,
    required: true,
    enum: config.game.gameModes,
    default: 'classic'
  },
  achievedAt: {
    type: Date,
    default: Date.now
  },
  rank: {
    type: Number,
    default: null
  },
  // 排行榜特有字段
  isAnonymous: {
    type: Boolean,
    default: false
  },
  isWeeklyBest: {
    type: Boolean,
    default: false
  },
  isMonthlyBest: {
    type: Boolean,
    default: false
  },
  isAllTimeBest: {
    type: Boolean,
    default: false
  },
  // 历史排名信息
  previousRank: {
    type: Number,
    default: null
  },
  rankChange: {
    type: Number,
    default: 0
  },
  // 性能指标
  metrics: {
    rating: {
      type: Number,
      default: 0
    },
    grade: {
      type: String,
      enum: ['C', 'B', 'A', 'S', 'SS'],
      default: 'C'
    },
    efficiency: {
      linesPerMinute: { type: Number, default: 0 },
      piecesPerMinute: { type: Number, default: 0 },
      scorePerMinute: { type: Number, default: 0 }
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
leaderboardSchema.index({ gameMode: 1, score: -1 });
leaderboardSchema.index({ playerId: 1, score: -1 });
leaderboardSchema.index({ achievedAt: -1 });
leaderboardSchema.index({ rank: 1 });
leaderboardSchema.index({ isWeeklyBest: 1 });
leaderboardSchema.index({ isMonthlyBest: 1 });
leaderboardSchema.index({ isAllTimeBest: 1 });
leaderboardSchema.index({ gameId: 1 }, { unique: true });

// 计算评分和等级中间件
leaderboardSchema.pre('save', function(next) {
  // 计算综合评分
  const scoreWeight = 0.6;
  const levelWeight = 0.2;
  const linesWeight = 0.2;

  const normalizedScore = Math.min(this.score / 100000, 1);
  const normalizedLevel = Math.min(this.level / 20, 1);
  const normalizedLines = Math.min(this.lines / 200, 1);

  this.metrics.rating = Math.round(
    (normalizedScore * scoreWeight +
     normalizedLevel * levelWeight +
     normalizedLines * linesWeight) * 100
  );

  // 计算等级
  if (this.score < 1000) {
    this.metrics.grade = 'C';
  } else if (this.score < 5000) {
    this.metrics.grade = 'B';
  } else if (this.score < 10000) {
    this.metrics.grade = 'A';
  } else if (this.score < 50000) {
    this.metrics.grade = 'S';
  } else {
    this.metrics.grade = 'SS';
  }

  // 计算效率指标
  if (this.playTime > 0) {
    const playTimeMinutes = this.playTime / 60;
    this.metrics.efficiency.linesPerMinute = this.lines / playTimeMinutes;
    this.metrics.efficiency.scorePerMinute = this.score / playTimeMinutes;
  }

  next();
});

// 静态方法：更新排行榜
leaderboardSchema.statics.updateLeaderboard = function(gameData) {
  return this.create({
    gameId: gameData._id,
    playerId: gameData.playerId,
    playerName: gameData.playerName,
    score: gameData.score,
    level: gameData.level,
    lines: gameData.lines,
    playTime: gameData.playTime,
    gameMode: gameData.gameMode,
    achievedAt: gameData.createdAt,
    isAnonymous: !gameData.playerId
  });
};

// 静态方法：获取排行榜
leaderboardSchema.statics.getLeaderboard = function(options = {}) {
  const {
    gameMode = 'classic',
    limit = 10,
    offset = 0,
    timeRange = 'all',
    includeAnonymous = true
  } = options;

  const query = { gameMode };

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
      query.achievedAt = { $gte: startDate };
    }
  }

  // 是否包含匿名玩家
  if (!includeAnonymous) {
    query.isAnonymous = false;
  }

  return this.find(query)
    .sort({ score: -1, achievedAt: -1 })
    .skip(offset)
    .limit(limit)
    .populate('playerId', 'username avatar')
    .lean();
};

// 静态方法：获取玩家排名
leaderboardSchema.statics.getPlayerRank = function(playerId, gameMode = 'classic') {
  return this.findOne({
    playerId: playerId,
    gameMode: gameMode
  })
  .sort({ score: -1 })
  .lean()
  .then(bestRecord => {
    if (!bestRecord) {
      return { rank: null, bestScore: 0 };
    }

    return this.countDocuments({
      gameMode: gameMode,
      score: { $gt: bestRecord.score }
    }).then(count => {
      return {
        rank: count + 1,
        bestScore: bestRecord.score,
        bestRecord: bestRecord
      };
    });
  });
};

// 静态方法：重新计算排名
leaderboardSchema.statics.recalculateRanks = function(gameMode = null) {
  const matchStage = {};
  if (gameMode) {
    matchStage.gameMode = gameMode;
  }

  return this.aggregate([
    { $match: matchStage },
    {
      $sort: { score: -1, achievedAt: -1 }
    },
    {
      $group: {
        _id: null,
        records: { $push: '$$ROOT' }
      }
    }
  ])
  .then(result => {
    if (result.length === 0) return [];

    const records = result[0].records;
    const updatePromises = records.map((record, index) => {
      const newRank = index + 1;
      const rankChange = record.rank ? newRank - record.rank : 0;

      return this.findByIdAndUpdate(
        record._id,
        {
          rank: newRank,
          previousRank: record.rank,
          rankChange: rankChange
        },
        { new: true }
      );
    });

    return Promise.all(updatePromises);
  });
};

// 静态方法：标记最佳记录
leaderboardSchema.statics.markBestRecords = function() {
  const now = new Date();
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  // 重置所有标记
  return this.updateMany({}, {
    isWeeklyBest: false,
    isMonthlyBest: false
  })
  .then(() => {
    // 标记本周最佳
    return this.aggregate([
      { $match: { achievedAt: { $gte: weekStart } } },
      {
        $group: {
          _id: { gameMode: '$gameMode', playerId: '$playerId' },
          bestRecord: { $first: '$$ROOT' }
        }
      }
    ])
    .then(weeklyResults => {
      const weeklyPromises = weeklyResults.map(result => {
        return this.findByIdAndUpdate(
          result.bestRecord._id,
          { isWeeklyBest: true }
        );
      });
      return Promise.all(weeklyPromises);
    });
  })
  .then(() => {
    // 标记本月最佳
    return this.aggregate([
      { $match: { achievedAt: { $gte: monthStart } } },
      {
        $group: {
          _id: { gameMode: '$gameMode', playerId: '$playerId' },
          bestRecord: { $first: '$$ROOT' }
        }
      }
    ])
    .then(monthlyResults => {
      const monthlyPromises = monthlyResults.map(result => {
        return this.findByIdAndUpdate(
          result.bestRecord._id,
          { isMonthlyBest: true }
        );
      });
      return Promise.all(monthlyPromises);
    });
  })
  .then(() => {
    // 标记历史最佳
    return this.aggregate([
      {
        $group: {
          _id: { gameMode: '$gameMode', playerId: '$playerId' },
          bestRecord: { $first: '$$ROOT' }
        }
      }
    ])
    .then(allTimeResults => {
      const allTimePromises = allTimeResults.map(result => {
        return this.findByIdAndUpdate(
          result.bestRecord._id,
          { isAllTimeBest: true }
        );
      });
      return Promise.all(allTimePromises);
    });
  });
};

// 静态方法：清理过期记录
leaderboardSchema.statics.cleanupOldRecords = function(daysOld = 365) {
  const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

  return this.deleteMany({
    achievedAt: { $lt: cutoffDate },
    isAnonymous: true,
    isWeeklyBest: false,
    isMonthlyBest: false,
    isAllTimeBest: false
  });
};

// 静态方法：获取排行榜统计
leaderboardSchema.statics.getLeaderboardStats = function(gameMode = null) {
  const matchStage = {};
  if (gameMode) {
    matchStage.gameMode = gameMode;
  }

  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalRecords: { $sum: 1 },
        totalPlayers: { $addToSet: '$playerId' },
        averageScore: { $avg: '$score' },
        highestScore: { $max: '$score' },
        averageRating: { $avg: '$metrics.rating' },
        gradeDistribution: {
          $push: '$metrics.grade'
        }
      }
    },
    {
      $project: {
        _id: 0,
        totalRecords: 1,
        totalPlayers: { $size: '$totalPlayers' },
        averageScore: { $round: ['$averageScore', 0] },
        highestScore: 1,
        averageRating: { $round: ['$averageRating', 0] },
        gradeDistribution: {
          C: {
            $size: {
              $filter: {
                input: '$gradeDistribution',
                cond: { $eq: ['$$this', 'C'] }
              }
            }
          },
          B: {
            $size: {
              $filter: {
                input: '$gradeDistribution',
                cond: { $eq: ['$$this', 'B'] }
              }
            }
          },
          A: {
            $size: {
              $filter: {
                input: '$gradeDistribution',
                cond: { $eq: ['$$this', 'A'] }
              }
            }
          },
          S: {
            $size: {
              $filter: {
                input: '$gradeDistribution',
                cond: { $eq: ['$$this', 'S'] }
              }
            }
          },
          SS: {
            $size: {
              $filter: {
                input: '$gradeDistribution',
                cond: { $eq: ['$$this', 'SS'] }
              }
            }
          }
        }
      }
    }
  ]);
};

// 虚拟字段：排名变化显示
leaderboardSchema.virtual('rankChangeDisplay').get(function() {
  if (this.rankChange > 0) {
    return `↑${this.rankChange}`;
  } else if (this.rankChange < 0) {
    return `↓${Math.abs(this.rankChange)}`;
  } else {
    return '—';
  }
});

// 虚拟字段：是否为新纪录
leaderboardSchema.virtual('isNewRecord').get(function() {
  return this.isWeeklyBest || this.isMonthlyBest || this.isAllTimeBest;
});

const Leaderboard = mongoose.model('Leaderboard', leaderboardSchema);

module.exports = Leaderboard;