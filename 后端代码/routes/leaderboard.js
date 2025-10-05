/**
 * 排行榜路由
 * 处理排行榜相关的API请求
 */

const express = require('express');
const router = express.Router();
const Leaderboard = require('../models/Leaderboard');
const Game = require('../models/Game');
const logger = require('../utils/logger');
const {
  validateGetLeaderboard,
  validateGetPlayerRank,
  validatePagination
} = require('../middleware/validation');
const { optionalAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   GET /leaderboard
 * @desc    获取排行榜
 * @access  Public
 */
router.get('/',
  validateGetLeaderboard,
  asyncHandler(async (req, res) => {
    const {
      gameMode = 'classic',
      limit = 10,
      offset = 0,
      timeRange = 'all',
      includeAnonymous = true,
      playerId
    } = req.query;

    // 获取排行榜数据
    const leaderboard = await Leaderboard.getLeaderboard({
      gameMode,
      limit: parseInt(limit),
      offset: parseInt(offset),
      timeRange,
      includeAnonymous: includeAnonymous === 'true'
    });

    // 处理排行榜数据，添加额外信息
    const processedLeaderboard = leaderboard.map((entry, index) => ({
      rank: offset + index + 1,
      playerName: entry.playerName,
      player: entry.playerId,
      score: entry.score,
      level: entry.level,
      lines: entry.lines,
      playTime: entry.playTime,
      gameMode: entry.gameMode,
      achievedAt: entry.achievedAt,
      isAnonymous: entry.isAnonymous,
      rating: entry.metrics.rating,
      grade: entry.metrics.grade,
      isNewRecord: entry.isNewRecord,
      rankChange: entry.rankChange,
      rankChangeDisplay: entry.rankChangeDisplay,
      isWeeklyBest: entry.isWeeklyBest,
      isMonthlyBest: entry.isMonthlyBest,
      isAllTimeBest: entry.isAllTimeBest
    }));

    // 获取总数
    const query = { gameMode };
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

    if (!includeAnonymous) {
      query.isAnonymous = false;
    }

    const total = await Leaderboard.countDocuments(query);

    // 如果提供了playerId，获取该玩家的排名
    let playerRank = null;
    if (playerId) {
      const rankData = await Leaderboard.getPlayerRank(playerId, gameMode);
      playerRank = rankData;
    }

    logger.game('排行榜查询', {
      gameMode,
      limit,
      offset,
      timeRange,
      total,
      playerId
    });

    return res.leaderboard(processedLeaderboard, total, playerRank);
  })
);

/**
 * @route   GET /leaderboard/player/:playerId/best
 * @desc    获取玩家最佳成绩
 * @access  Public
 */
router.get('/player/:playerId/best',
  validateGetPlayerRank,
  asyncHandler(async (req, res) => {
    const { playerId } = req.params;

    // 获取各游戏模式的最佳成绩
    const gameModes = ['classic', 'timed', 'custom'];
    const bestScores = {};

    for (const mode of gameModes) {
      const rankData = await Leaderboard.getPlayerRank(playerId, mode);
      bestScores[mode] = rankData;

      // 如果有记录，获取更多详细信息
      if (rankData.bestRecord) {
        const recentGames = await Game.find({
          playerId,
          gameMode: mode,
          isCompleted: true
        })
        .sort({ score: -1 })
        .limit(5)
        .select('score level lines playTime createdAt')
        .lean();

        bestScores[mode].recentGames = recentGames;
      }
    }

    // 获取玩家总体统计
    const Player = require('../models/Player');
    const player = await Player.findById(playerId);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    const overallStats = {
      totalGames: player.stats.totalGames,
      totalPlayTime: player.stats.totalPlayTime,
      highestScore: player.stats.highestScore,
      averageScore: player.stats.averageScore,
      totalLines: player.stats.totalLines,
      favoriteGameMode: player.stats.favoriteGameMode,
      achievements: player.stats.achievements,
      playerLevel: player.playerLevel
    };

    logger.game('玩家最佳成绩查询', {
      playerId,
      username: player.username
    });

    return res.success({
      playerId: player._id,
      username: player.username,
      isGuest: player.isGuest,
      bestScores,
      overallStats
    }, '获取玩家最佳成绩成功');
  })
);

/**
 * @route   GET /leaderboard/stats
 * @desc    获取排行榜统计信息
 * @access  Public
 */
router.get('/stats',
  asyncHandler(async (req, res) => {
    const { gameMode } = req.query;

    // 获取排行榜统计
    const leaderboardStats = await Leaderboard.getLeaderboardStats(gameMode);

    // 获取各模式排名前10的分数
    const topScores = {};
    const gameModes = ['classic', 'timed', 'custom'];

    for (const mode of gameModes) {
      const topEntries = await Leaderboard.getLeaderboard({
        gameMode: mode,
        limit: 10
      });

      topScores[mode] = topEntries.map((entry, index) => ({
        rank: index + 1,
        playerName: entry.playerName,
        score: entry.score,
        achievedAt: entry.achievedAt,
        isNewRecord: entry.isNewRecord
      }));
    }

    // 获取今日新纪录数
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayRecords = await Leaderboard.countDocuments({
      achievedAt: { $gte: today, $lt: tomorrow },
      $or: [
        { isWeeklyBest: true },
        { isMonthlyBest: true },
        { isAllTimeBest: true }
      ]
    });

    // 获取本周新纪录数
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const weekRecords = await Leaderboard.countDocuments({
      achievedAt: { $gte: weekAgo },
      $or: [
        { isWeeklyBest: true },
        { isMonthlyBest: true },
        { isAllTimeBest: true }
      ]
    });

    const stats = {
      leaderboardStats: leaderboardStats[0] || null,
      topScores,
      todayRecords,
      weekRecords,
      updateInfo: {
        lastUpdated: new Date(),
        nextUpdate: new Date(Date.now() + 5 * 60 * 1000) // 5分钟后更新
      }
    };

    return res.stats(stats);
  })
);

/**
 * @route   GET /leaderboard/history/:gameMode
 * @desc    获取指定模式的历史排行榜变化
 * @access  Public
 */
router.get('/history/:gameMode',
  validatePagination,
  asyncHandler(async (req, res) => {
    const { gameMode } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // 获取有排名变化的记录
    const history = await Leaderboard.find({
      gameMode,
      rankChange: { $ne: 0 }
    })
    .sort({ achievedAt: -1 })
    .limit(parseInt(limit))
    .skip((parseInt(page) - 1) * parseInt(limit))
    .select('playerName rank previousRank rankChange achievedAt score')
    .lean();

    const total = await Leaderboard.countDocuments({
      gameMode,
      rankChange: { $ne: 0 }
    });

    const processedHistory = history.map(entry => ({
      playerName: entry.playerName,
      currentRank: entry.rank,
      previousRank: entry.previousRank,
      rankChange: entry.rankChange,
      rankChangeDisplay: entry.rankChange > 0 ? `↑${entry.rankChange}` : `↓${Math.abs(entry.rankChange)}`,
      score: entry.score,
      changeDate: entry.achievedAt
    }));

    return res.paginated(processedHistory, {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: parseInt(page) * parseInt(limit) < total,
      hasPrev: parseInt(page) > 1
    }, '获取排行榜历史成功');
  })
);

/**
 * @route   POST /leaderboard/recalculate
 * @desc    重新计算排行榜排名 (仅限管理员)
 * @access  Private (Admin)
 */
router.post('/recalculate',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    // 检查管理员权限
    if (!req.user || req.user.role !== 'admin') {
      return res.forbidden('需要管理员权限');
    }

    const { gameMode } = req.body;

    try {
      // 重新计算排名
      await Leaderboard.recalculateRanks(gameMode);

      // 标记最佳记录
      await Leaderboard.markBestRecords();

      logger.game('排行榜重新计算', {
        gameMode,
        adminId: req.user.id,
        adminName: req.user.username
      });

      return res.success(null, '排行榜重新计算完成');
    } catch (error) {
      logger.error('排行榜重新计算失败', error);
      return res.internalServerError('排行榜重新计算失败');
    }
  })
);

/**
 * @route   GET /leaderboard/achievements
 * @desc    获取排行榜成就统计
 * @access  Public
 */
router.get('/achievements',
  asyncHandler(async (req, res) => {
    // 获取等级分布
    const gradeDistribution = await Leaderboard.aggregate([
      {
        $group: {
          _id: '$metrics.grade',
          count: { $sum: 1 },
          totalScore: { $sum: '$score' },
          avgScore: { $avg: '$score' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // 获取评分分布
    const ratingRanges = [
      { name: '新手', min: 0, max: 20 },
      { name: '初级', min: 20, max: 40 },
      { name: '中级', min: 40, max: 60 },
      { name: '高级', min: 60, max: 80 },
      { name: '专家', min: 80, max: 100 }
    ];

    const ratingDistribution = [];
    for (const range of ratingRanges) {
      const count = await Leaderboard.countDocuments({
        'metrics.rating': { $gte: range.min, $lt: range.max }
      });

      ratingDistribution.push({
        name: range.name,
        range: `${range.min}-${range.max}`,
        count
      });
    }

    // 获取时间分布（最近7天的新记录）
    const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const timeDistribution = await Leaderboard.aggregate([
      { $match: { achievedAt: { $gte: lastWeek } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$achievedAt' } },
          count: { $sum: 1 },
          avgScore: { $avg: '$score' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // 获取模式分布
    const modeDistribution = await Leaderboard.aggregate([
      {
        $group: {
          _id: '$gameMode',
          count: { $sum: 1 },
          avgScore: { $avg: '$score' },
          highestScore: { $max: '$score' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const achievements = {
      gradeDistribution,
      ratingDistribution,
      timeDistribution: timeDistribution.map(item => ({
        date: item._id,
        count: item.count,
        avgScore: Math.round(item.avgScore)
      })),
      modeDistribution: modeDistribution.map(item => ({
        mode: item._id,
        count: item.count,
        avgScore: Math.round(item.avgScore),
        highestScore: item.highestScore
      }))
    };

    return res.success(achievements, '获取成就统计成功');
  })
);

/**
 * @route   GET /leaderboard/search
 * @desc    搜索排行榜中的玩家
 * @access  Public
 */
router.get('/search',
  asyncHandler(async (req, res) => {
    const { q: query, gameMode = 'classic', limit = 10 } = req.query;

    if (!query || query.length < 2) {
      return res.badRequest('搜索关键词至少需要2个字符');
    }

    // 搜索玩家
    const searchResults = await Leaderboard.find({
      gameMode,
      playerName: { $regex: query, $options: 'i' }
    })
    .sort({ score: -1 })
    .limit(parseInt(limit))
    .populate('playerId', 'username avatar')
    .lean();

    const processedResults = searchResults.map((entry, index) => ({
      rank: index + 1,
      playerName: entry.playerName,
      player: entry.playerId,
      score: entry.score,
      level: entry.level,
      lines: entry.lines,
      gameMode: entry.gameMode,
      achievedAt: entry.achievedAt,
      grade: entry.metrics.grade
    }));

    logger.game('排行榜搜索', {
      query,
      gameMode,
      resultCount: processedResults.length
    });

    return res.success(processedResults, '搜索完成');
  })
);

module.exports = router;