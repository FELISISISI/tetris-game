/**
 * 游戏路由
 * 处理游戏相关的API请求
 */

const express = require('express');
const router = express.Router();
const Game = require('../models/Game');
const Leaderboard = require('../models/Leaderboard');
const Player = require('../models/Player');
const logger = require('../utils/logger');
const {
  validateStartGame,
  validateEndGame,
  validateUpdateGameDetails,
  validateGameStats,
  validatePagination
} = require('../middleware/validation');
const { optionalAuth, sessionAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /games/start
 * @desc    开始新游戏
 * @access  Public (可选认证)
 */
router.post('/start',
  optionalAuth(),
  validateStartGame,
  asyncHandler(async (req, res) => {
    const { playerId, gameMode, playerName } = req.body;

    // 生成唯一的游戏会话ID
    const sessionId = `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 创建游戏记录
    const game = new Game({
      playerId: req.user ? req.user.id : playerId,
      sessionId,
      playerName: req.user ? req.user.username : playerName,
      gameMode,
      startTime: new Date(),
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await game.save();

    // 如果用户已登录，创建或更新玩家统计
    if (req.user && !req.user.isGuest) {
      await Player.findByIdAndUpdate(req.user.id, {
        $set: { lastLoginAt: new Date(), lastLoginIP: req.ip }
      });
    }

    logger.game('游戏开始', {
      sessionId,
      playerId: game.playerId,
      playerName: game.playerName,
      gameMode,
      ip: req.ip
    });

    return res.gameStarted(sessionId, game.startTime);
  })
);

/**
 * @route   POST /games/end
 * @desc    结束游戏并记录结果
 * @access  Public (可选认证)
 */
router.post('/end',
  optionalAuth(),
  validateEndGame,
  asyncHandler(async (req, res) => {
    const { sessionId, score, level, lines, playTime, isCompleted, details } = req.body;

    // 查找游戏记录
    const game = await Game.findOne({ sessionId });
    if (!game) {
      return res.notFound('游戏会话不存在');
    }

    // 验证游戏所有权
    if (req.user && game.playerId && game.playerId.toString() !== req.user.id) {
      return res.forbidden('无权操作此游戏会话');
    }

    // 更新游戏数据
    game.score = score;
    game.level = level;
    game.lines = lines;
    game.playTime = playTime;
    game.endTime = new Date();
    game.isCompleted = isCompleted;

    // 添加游戏详情
    if (details) {
      Object.assign(game.details, details);
    }

    await game.save();

    // 更新排行榜
    const leaderboardEntry = await Leaderboard.updateLeaderboard(game);

    // 更新玩家统计
    let playerRank = null;
    if (game.playerId) {
      const player = await Player.findById(game.playerId);
      if (player) {
        await player.updateGameStats({
          score,
          level,
          lines,
          playTime,
          gameMode: game.gameMode
        });

        // 获取玩家排名
        const rankData = await Leaderboard.getPlayerRank(player._id, game.gameMode);
        playerRank = rankData.rank;
      }
    }

    // 检查是否为新纪录
    const isNewRecord = await checkNewRecord(game);

    logger.game('游戏结束', {
      sessionId,
      playerId: game.playerId,
      playerName: game.playerName,
      score,
      level,
      lines,
      playTime,
      gameMode: game.gameMode,
      isNewRecord
    });

    return res.gameEnded(game._id, playerRank, isNewRecord);
  })
);

/**
 * @route   PUT /games/:sessionId/details
 * @desc    更新游戏详细数据
 * @access  Public (可选认证)
 */
router.put('/:sessionId/details',
  optionalAuth(),
  validateUpdateGameDetails,
  asyncHandler(async (req, res) => {
    const { sessionId } = req.params;
    const { details } = req.body;

    // 查找游戏记录
    const game = await Game.findOne({ sessionId });
    if (!game) {
      return res.notFound('游戏会话不存在');
    }

    // 验证游戏所有权
    if (req.user && game.playerId && game.playerId.toString() !== req.user.id) {
      return res.forbidden('无权操作此游戏会话');
    }

    // 更新游戏详情
    Object.assign(game.details, details);
    await game.save();

    logger.game('游戏详情更新', {
      sessionId,
      updatedFields: Object.keys(details)
    });

    return res.success(game, '游戏详情更新成功');
  })
);

/**
 * @route   GET /games/:sessionId
 * @desc    获取游戏详情
 * @access  Public (可选认证)
 */
router.get('/:sessionId',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const { sessionId } = req.params;

    // 查找游戏记录
    const game = await Game.findOne({ sessionId })
      .populate('playerId', 'username avatar');

    if (!game) {
      return res.notFound('游戏会话不存在');
    }

    // 验证游戏所有权
    if (req.user && game.playerId && game.playerId.toString() !== req.user.id) {
      // 只返回公开信息
      const publicInfo = {
        sessionId: game.sessionId,
        playerName: game.playerName,
        score: game.score,
        level: game.level,
        lines: game.lines,
        gameMode: game.gameMode,
        startTime: game.startTime,
        endTime: game.endTime,
        isCompleted: game.isCompleted
      };

      return res.success(publicInfo, '获取游戏信息成功');
    }

    return res.success(game, '获取游戏信息成功');
  })
);

/**
 * @route   GET /games/stats/global
 * @desc    获取全局游戏统计
 * @access  Public
 */
router.get('/stats/global',
  validateGameStats,
  asyncHandler(async (req, res) => {
    const { gameMode, timeRange } = req.query;

    // 获取游戏统计
    const [gameStats, statsByMode, leaderboardStats] = await Promise.all([
      Game.getGameStats({ gameMode, timeRange }),
      Game.getStatsByMode(),
      Leaderboard.getLeaderboardStats(gameMode)
    ]);

    // 获取今日游戏数
    const todayGames = await Game.countDocuments({
      createdAt: {
        $gte: new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())
      }
    });

    // 获取活跃玩家数
    const activePlayers = await Game.distinct('playerId', {
      playerId: { $ne: null },
      createdAt: {
        $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 最近7天
      }
    });

    const globalStats = {
      totalGames: gameStats[0]?.totalGames || 0,
      totalPlayers: gameStats[0]?.totalPlayers || 0,
      averageScore: gameStats[0]?.averageScore || 0,
      highestScore: gameStats[0]?.highestScore || 0,
      totalPlayTime: gameStats[0]?.totalPlayTime || 0,
      averagePlayTime: gameStats[0]?.averagePlayTime || 0,
      totalLines: gameStats[0]?.totalLines || 0,
      averageLines: gameStats[0]?.averageLines || 0,
      gamesToday: todayGames,
      activePlayers: activePlayers.length,
      popularGameMode: statsByMode.length > 0 ? statsByMode[0].mode : 'classic',
      statsByMode: statsByMode,
      leaderboardDistribution: leaderboardStats[0] || null
    };

    return res.stats(globalStats);
  })
);

/**
 * @route   GET /games/stats/player/:playerId
 * @desc    获取玩家游戏统计
 * @access  Public (可选认证)
 */
router.get('/stats/player/:playerId',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const { playerId } = req.params;

    // 查找玩家
    const player = await Player.findById(playerId);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 获取玩家最佳成绩
    const bestScores = await Game.getPlayerBestScores(playerId, 5);

    // 获取玩家排行榜排名
    const ranks = {};
    for (const mode of ['classic', 'timed', 'custom']) {
      const rankData = await Leaderboard.getPlayerRank(playerId, mode);
      ranks[mode] = rankData;
    }

    // 获取最近30天的游戏统计
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentGames = await Game.find({
      playerId,
      createdAt: { $gte: thirtyDaysAgo },
      isCompleted: true
    })
    .sort({ createdAt: -1 })
    .limit(10);

    // 计算最近表现
    const recentPerformance = calculateRecentPerformance(recentGames);

    const playerStats = {
      playerId: player._id,
      username: player.username,
      isGuest: player.isGuest,
      stats: player.stats,
      bestScores,
      ranks,
      achievements: player.stats.achievements,
      recentPerformance,
      playerLevel: player.playerLevel,
      isNewPlayer: player.isNewPlayer
    };

    return res.stats(playerStats);
  })
);

/**
 * @route   GET /games/recent
 * @desc    获取最近游戏记录
 * @access  Public
 */
router.get('/recent',
  validatePagination,
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = req.query;

    const games = await Game.find({ isCompleted: true })
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .populate('playerId', 'username avatar')
      .lean();

    const total = await Game.countDocuments({ isCompleted: true });

    return res.paginated(games, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: offset + limit < total,
      hasPrev: offset > 0
    }, '获取最近游戏记录成功');
  })
);

/**
 * @route   DELETE /games/:sessionId
 * @desc    删除游戏记录 (仅限管理员)
 * @access  Private (Admin)
 */
router.delete('/:sessionId',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const { sessionId } = req.params;

    // 检查管理员权限
    if (!req.user || req.user.role !== 'admin') {
      return res.forbidden('需要管理员权限');
    }

    // 删除游戏记录
    const game = await Game.findOneAndDelete({ sessionId });
    if (!game) {
      return res.notFound('游戏会话不存在');
    }

    // 同时删除排行榜记录
    await Leaderboard.deleteMany({ gameId: game._id });

    logger.game('游戏记录删除', {
      sessionId,
      deletedBy: req.user.id
    });

    return res.noContent('游戏记录删除成功');
  })
);

/**
 * 检查是否为新纪录
 */
async function checkNewRecord(game) {
  try {
    // 检查是否为玩家的最佳成绩
    const playerBest = await Game.findOne({
      playerId: game.playerId,
      gameMode: game.gameMode,
      isCompleted: true
    })
    .sort({ score: -1 })
    .limit(1);

    if (!playerBest || game.score > playerBest.score) {
      return true;
    }

    // 检查是否进入排行榜前10
    const leaderboardCount = await Leaderboard.countDocuments({
      gameMode: game.gameMode,
      score: { $gt: game.score }
    });

    return leaderboardCount < 10;
  } catch (error) {
    logger.error('检查新纪录失败', error);
    return false;
  }
}

/**
 * 计算最近表现
 */
function calculateRecentPerformance(recentGames) {
  if (recentGames.length === 0) {
    return [];
  }

  const performance = [];
  const groupedByDate = {};

  recentGames.forEach(game => {
    const date = game.createdAt.toISOString().split('T')[0];
    if (!groupedByDate[date]) {
      groupedByDate[date] = [];
    }
    groupedByDate[date].push(game);
  });

  Object.keys(groupedByDate).sort().reverse().forEach(date => {
    const games = groupedByDate[date];
    const totalScore = games.reduce((sum, game) => sum + game.score, 0);
    const avgScore = Math.round(totalScore / games.length);
    const bestScore = Math.max(...games.map(game => game.score));

    performance.push({
      date,
      games: games.length,
      avgScore,
      bestScore
    });
  });

  return performance.slice(0, 7); // 返回最近7天的数据
}

module.exports = router;