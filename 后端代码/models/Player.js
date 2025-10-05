/**
 * 玩家数据模型
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../config/app');

const playerSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 20,
    match: /^[a-zA-Z0-9_]+$/, // 只允许字母、数字和下划线
    index: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    sparse: true, // 允许多个null值
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    index: true
  },
  password: {
    type: String,
    minlength: 6,
    maxlength: 50,
    select: false // 默认查询时不返回密码
  },
  avatar: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isGuest: {
    type: Boolean,
    default: false // 标记是否为游客账户
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  lastLoginIP: {
    type: String,
    default: null
  },
  // 游戏统计信息
  stats: {
    totalGames: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPlayTime: {
      type: Number,
      default: 0,
      min: 0
    },
    highestScore: {
      type: Number,
      default: 0,
      min: 0
    },
    averageScore: {
      type: Number,
      default: 0,
      min: 0
    },
    totalLines: {
      type: Number,
      default: 0,
      min: 0
    },
    favoriteGameMode: {
      type: String,
      enum: config.game.gameModes,
      default: 'classic'
    },
    achievements: [{
      type: {
        type: String,
        required: true
      },
      name: {
        type: String,
        required: true
      },
      description: String,
      achievedAt: {
        type: Date,
        default: Date.now
      },
      icon: String
    }],
    // 游戏模式统计
    statsByMode: [{
      mode: {
        type: String,
        enum: config.game.gameModes,
        required: true
      },
      games: {
        type: Number,
        default: 0
      },
      highestScore: {
        type: Number,
        default: 0
      },
      averageScore: {
        type: Number,
        default: 0
      },
      totalLines: {
        type: Number,
        default: 0
      },
      playTime: {
        type: Number,
        default: 0
      }
    }]
  },
  // 偏好设置
  preferences: {
    soundEnabled: {
      type: Boolean,
      default: true
    },
    musicEnabled: {
      type: Boolean,
      default: true
    },
    difficulty: {
      type: String,
      enum: ['easy', 'normal', 'hard'],
      default: 'normal'
    },
    theme: {
      type: String,
      enum: ['classic', 'modern', 'dark'],
      default: 'classic'
    },
    controls: {
      moveLeft: {
        type: String,
        default: 'ArrowLeft'
      },
      moveRight: {
        type: String,
        default: 'ArrowRight'
      },
      rotate: {
        type: String,
        default: 'ArrowUp'
      },
      softDrop: {
        type: String,
        default: 'ArrowDown'
      },
      hardDrop: {
        type: String,
        default: ' '
      },
      pause: {
        type: String,
        default: 'p'
      }
    }
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.__v;
      return ret;
    }
  }
});

// 索引
playerSchema.index({ username: 1 }, { unique: true });
playerSchema.index({ email: 1 }, { unique: true, sparse: true });
playerSchema.index({ 'stats.highestScore': -1 });
playerSchema.index({ isActive: 1 });
playerSchema.index({ createdAt: -1 });

// 密码加密中间件
playerSchema.pre('save', async function(next) {
  // 只有密码字段被修改时才加密
  if (!this.isModified('password')) {
    return next();
  }

  try {
    // 加密密码
    const salt = await bcrypt.genSalt(config.bcrypt.saltRounds);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// 更新统计信息中间件
playerSchema.pre('save', function(next) {
  if (this.isModified('stats.totalGames') && this.stats.totalGames > 0) {
    // 计算平均分数
    this.stats.averageScore = this.stats.totalGames > 0 ?
      Math.round(this.stats.highestScore / this.stats.totalGames) : 0;
  }
  next();
});

// 实例方法：验证密码
playerSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

// 实例方法：生成JWT Token
playerSchema.methods.generateAuthToken = function() {
  const jwt = require('jsonwebtoken');
  const payload = {
    id: this._id,
    username: this.username,
    type: 'auth'
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience
  });
};

// 实例方法：生成刷新Token
playerSchema.methods.generateRefreshToken = function() {
  const jwt = require('jsonwebtoken');
  const payload = {
    id: this._id,
    username: this.username,
    type: 'refresh'
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.refreshExpiresIn,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience
  });
};

// 实例方法：更新最后登录信息
playerSchema.methods.updateLastLogin = function(ip = null) {
  this.lastLoginAt = new Date();
  if (ip) {
    this.lastLoginIP = ip;
  }
  return this.save();
};

// 实例方法：更新游戏统计
playerSchema.methods.updateGameStats = function(gameData) {
  const { score, level, lines, playTime, gameMode } = gameData;

  // 更新总体统计
  this.stats.totalGames += 1;
  this.stats.totalPlayTime += Math.floor(playTime / 60); // 转换为分钟
  this.stats.totalLines += lines;

  if (score > this.stats.highestScore) {
    this.stats.highestScore = score;
  }

  // 更新平均分数
  this.stats.averageScore = Math.round(
    (this.stats.averageScore * (this.stats.totalGames - 1) + score) / this.stats.totalGames
  );

  // 更新模式统计
  let modeStats = this.stats.statsByMode.find(stat => stat.mode === gameMode);
  if (!modeStats) {
    modeStats = {
      mode: gameMode,
      games: 0,
      highestScore: 0,
      averageScore: 0,
      totalLines: 0,
      playTime: 0
    };
    this.stats.statsByMode.push(modeStats);
  }

  modeStats.games += 1;
  modeStats.playTime += Math.floor(playTime / 60);
  modeStats.totalLines += lines;

  if (score > modeStats.highestScore) {
    modeStats.highestScore = score;
  }

  modeStats.averageScore = Math.round(
    (modeStats.averageScore * (modeStats.games - 1) + score) / modeStats.games
  );

  // 更新最喜欢的游戏模式
  const mostPlayedMode = this.stats.statsByMode
    .sort((a, b) => b.games - a.games)[0];
  if (mostPlayedMode) {
    this.stats.favoriteGameMode = mostPlayedMode.mode;
  }

  return this.save();
};

// 实例方法：添加成就
playerSchema.methods.addAchievement = function(achievement) {
  // 检查是否已经获得该成就
  const existingAchievement = this.stats.achievements.find(
    ach => ach.type === achievement.type
  );

  if (!existingAchievement) {
    this.stats.achievements.push({
      ...achievement,
      achievedAt: new Date()
    });
    return this.save();
  }

  return Promise.resolve(this);
};

// 静态方法：创建游客账户
playerSchema.statics.createGuest = function(displayName) {
  const username = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  return this.create({
    username,
    isGuest: true,
    isActive: true
  });
};

// 静态方法：查找活跃玩家
playerSchema.statics.findActive = function() {
  return this.find({ isActive: true });
};

// 静态方法：按分数排名
playerSchema.statics.findByScoreRank = function(limit = 10) {
  return this.find({
    isActive: true,
    'stats.highestScore': { $gt: 0 }
  })
  .sort({ 'stats.highestScore': -1 })
  .limit(limit)
  .select('username stats.highestScore stats.totalGames createdAt avatar');
};

// 静态方法：获取排行榜位置
playerSchema.statics.getLeaderboardRank = function(playerId) {
  return this.countDocuments({
    'stats.highestScore': { $gt: 0 },
    isActive: true
  })
  .then(total => {
    return this.findOne({ _id: playerId })
      .select('stats.highestScore')
      .then(player => {
        if (!player || player.stats.highestScore === 0) {
          return { rank: null, totalPlayers: total };
        }

        return this.countDocuments({
          'stats.highestScore': { $gt: player.stats.highestScore },
          isActive: true
        }).then(count => {
          return {
            rank: count + 1,
            totalPlayers: total
          };
        });
      });
  });
};

// 虚拟字段：总排名
playerSchema.virtual('rank', {
  ref: 'Player',
  localField: '_id',
  foreignField: '_id',
  justOne: true
});

// 虚拟字段：是否为新玩家
playerSchema.virtual('isNewPlayer').get(function() {
  return this.stats.totalGames === 0;
});

// 虚拟字段：玩家等级（基于游戏次数）
playerSchema.virtual('playerLevel').get(function() {
  const games = this.stats.totalGames;
  if (games < 5) return '新手';
  if (games < 20) return '初级';
  if (games < 50) return '中级';
  if (games < 100) return '高级';
  return '大师';
});

const Player = mongoose.model('Player', playerSchema);

module.exports = Player;