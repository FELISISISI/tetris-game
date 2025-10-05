/**
 * 玩家路由
 * 处理玩家相关的API请求
 */

const express = require('express');
const router = express.Router();
const Player = require('../models/Player');
const Game = require('../models/Game');
const Leaderboard = require('../models/Leaderboard');
const logger = require('../utils/logger');
const bcrypt = require('bcryptjs');
const config = require('../config/app');
const {
  validatePlayerRegister,
  validatePlayerLogin,
  validateUpdateProfile,
  validateChangePassword,
  validatePlayerId
} = require('../middleware/validation');
const { requiredAuth, optionalAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /players/register
 * @desc    玩家注册
 * @access  Public
 */
router.post('/register',
  validatePlayerRegister,
  asyncHandler(async (req, res) => {
    const { username, email, password } = req.body;

    // 检查用户名是否已存在
    const existingUsername = await Player.findOne({ username });
    if (existingUsername) {
      return res.conflict('用户名已存在');
    }

    // 检查邮箱是否已存在
    if (email) {
      const existingEmail = await Player.findOne({ email });
      if (existingEmail) {
        return res.conflict('邮箱已被使用');
      }
    }

    // 创建新玩家
    const player = new Player({
      username,
      email,
      password,
      isActive: true,
      isGuest: false
    });

    await player.save();

    // 生成JWT Token
    const token = player.generateAuthToken();

    logger.auth('玩家注册', {
      playerId: player._id,
      username: player.username,
      email: player.email,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return res.registered(player._id, player.username, token);
  })
);

/**
 * @route   POST /players/login
 * @desc    玩家登录
 * @access  Public
 */
router.post('/login',
  validatePlayerLogin,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    // 查找玩家（支持用户名或邮箱登录）
    const player = await Player.findOne({
      $or: [
        { username },
        { email: username }
      ]
    }).select('+password');

    if (!player) {
      logger.auth('登录失败 - 用户不存在', {
        username,
        ip: req.ip
      });
      return res.unauthorized('用户名或密码错误');
    }

    // 检查账户状态
    if (!player.isActive) {
      logger.auth('登录失败 - 账户禁用', {
        playerId: player._id,
        username: player.username,
        ip: req.ip
      });
      return res.forbidden('账户已被禁用');
    }

    // 验证密码
    const isPasswordValid = await player.comparePassword(password);
    if (!isPasswordValid) {
      logger.auth('登录失败 - 密码错误', {
        playerId: player._id,
        username: player.username,
        ip: req.ip
      });
      return res.unauthorized('用户名或密码错误');
    }

    // 更新最后登录信息
    await player.updateLastLogin(req.ip);

    // 生成JWT Token
    const token = player.generateAuthToken();

    logger.auth('玩家登录成功', {
      playerId: player._id,
      username: player.username,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return res.loggedIn(player._id, player.username, token);
  })
);

/**
 * @route   GET /players/profile
 * @desc    获取当前玩家信息
 * @access  Private
 */
router.get('/profile',
  requiredAuth(),
  asyncHandler(async (req, res) => {
    const player = await Player.findById(req.user.id);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 获取玩家排名信息
    const ranks = {};
    for (const mode of ['classic', 'timed', 'custom']) {
      const rankData = await Leaderboard.getPlayerRank(player._id, mode);
      ranks[mode] = rankData.rank;
    }

    const profileData = {
      ...player.toJSON(),
      ranks,
      playerLevel: player.playerLevel,
      isNewPlayer: player.isNewPlayer
    };

    return res.profile(profileData);
  })
);

/**
 * @route   GET /players/:playerId
 * @desc    获取指定玩家信息
 * @access  Public
 */
router.get('/:playerId',
  optionalAuth(),
  validatePlayerId,
  asyncHandler(async (req, res) => {
    const { playerId } = req.params;

    const player = await Player.findById(playerId);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 如果是查看他人信息，只返回公开数据
    if (req.user && req.user.id !== playerId) {
      const publicProfile = {
        _id: player._id,
        username: player.username,
        avatar: player.avatar,
        createdAt: player.createdAt,
        stats: {
          totalGames: player.stats.totalGames,
          highestScore: player.stats.highestScore,
          averageScore: player.stats.averageScore,
          totalLines: player.stats.totalLines,
          favoriteGameMode: player.stats.favoriteGameMode
        },
        playerLevel: player.playerLevel
      };

      // 获取该玩家的排名
      const ranks = {};
      for (const mode of ['classic', 'timed', 'custom']) {
        const rankData = await Leaderboard.getPlayerRank(player._id, mode);
        ranks[mode] = rankData.rank;
      }

      publicProfile.ranks = ranks;

      return res.profile(publicProfile);
    }

    // 如果是查看自己的信息，返回完整数据
    const profileData = {
      ...player.toJSON(),
      playerLevel: player.playerLevel,
      isNewPlayer: player.isNewPlayer
    };

    return res.profile(profileData);
  })
);

/**
 * @route   PUT /players/profile
 * @desc    更新玩家信息
 * @access  Private
 */
router.put('/profile',
  requiredAuth(),
  validateUpdateProfile,
  asyncHandler(async (req, res) => {
    const { username, email, avatar, preferences } = req.body;
    const player = await Player.findById(req.user.id);

    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 检查用户名是否已被其他用户使用
    if (username && username !== player.username) {
      const existingUsername = await Player.findOne({
        username,
        _id: { $ne: player._id }
      });
      if (existingUsername) {
        return res.conflict('用户名已被使用');
      }
    }

    // 检查邮箱是否已被其他用户使用
    if (email && email !== player.email) {
      const existingEmail = await Player.findOne({
        email,
        _id: { $ne: player._id }
      });
      if (existingEmail) {
        return res.conflict('邮箱已被使用');
      }
    }

    // 更新玩家信息
    if (username) player.username = username;
    if (email) player.email = email;
    if (avatar !== undefined) player.avatar = avatar;
    if (preferences) {
      player.preferences = { ...player.preferences, ...preferences };
    }

    await player.save();

    logger.auth('玩家信息更新', {
      playerId: player._id,
      username: player.username,
      updatedFields: Object.keys(req.body)
    });

    return res.success(player, '信息更新成功');
  })
);

/**
 * @route   PUT /players/password
 * @desc    修改密码
 * @access  Private
 */
router.put('/password',
  requiredAuth(),
  validateChangePassword,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const player = await Player.findById(req.user.id).select('+password');

    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 验证当前密码
    const isCurrentPasswordValid = await player.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.unauthorized('当前密码错误');
    }

    // 更新密码
    player.password = newPassword;
    await player.save();

    logger.auth('密码修改', {
      playerId: player._id,
      username: player.username,
      ip: req.ip
    });

    return res.success(null, '密码修改成功');
  })
);

/**
 * @route   GET /players/:playerId/games
 * @desc    获取玩家游戏历史
 * @access  Public
 */
router.get('/:playerId/games',
  validatePlayerId,
  validatePagination,
  asyncHandler(async (req, res) => {
    const { playerId } = req.params;
    const { page = 1, limit = 20, gameMode } = req.query;

    const player = await Player.findById(playerId);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 构建查询条件
    const query = { playerId };
    if (gameMode) {
      query.gameMode = gameMode;
    }

    // 获取游戏记录
    const games = await Game.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .select('score level lines playTime gameMode createdAt isCompleted')
      .lean();

    const total = await Game.countDocuments(query);

    // 处理游戏数据
    const processedGames = games.map(game => ({
      ...game,
      playTimeMinutes: Math.floor(game.playTime / 60),
      grade: game.grade,
      isNewRecord: game.isNewRecord
    }));

    return res.paginated(processedGames, {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: parseInt(page) * parseInt(limit) < total,
      hasPrev: parseInt(page) > 1
    }, '获取游戏历史成功');
  })
);

/**
 * @route   GET /players/:playerId/achievements
 * @desc    获取玩家成就
 * @access  Public
 */
router.get('/:playerId/achievements',
  validatePlayerId,
  asyncHandler(async (req, res) => {
    const { playerId } = req.params;

    const player = await Player.findById(playerId);
    if (!player) {
      return res.notFound('玩家不存在');
    }

    // 获取玩家成就
    const achievements = player.stats.achievements || [];

    // 定义成就模板
    const achievementTemplates = {
      first_game: {
        name: '初次游戏',
        description: '完成第一局游戏',
        icon: '🎮'
      },
      score_1000: {
        name: '新手',
        description: '单局得分超过1000分',
        icon: '🌟'
      },
      score_5000: {
        name: '初级玩家',
        description: '单局得分超过5000分',
        icon: '⭐'
      },
      score_10000: {
        name: '中级玩家',
        description: '单局得分超过10000分',
        icon: '🌠'
      },
      score_50000: {
        name: '高级玩家',
        description: '单局得分超过50000分',
        icon: '💫'
      },
      games_10: {
        name: '游戏达人',
        description: '完成10局游戏',
        icon: '🏆'
      },
      games_50: {
        name: '游戏专家',
        description: '完成50局游戏',
        icon: '🥇'
      },
      games_100: {
        name: '游戏大师',
        description: '完成100局游戏',
        icon: '👑'
      },
      lines_100: {
        name: '消行新手',
        description: '累计消除100行',
        icon: '📏'
      },
      lines_500: {
        name: '消行达人',
        description: '累计消除500行',
        icon: '📐'
      },
      tetris: {
        name: '俄罗斯方块',
        description: '一次消除4行',
        icon: '🎯'
      }
    };

    // 检查并添加新成就
    const newAchievements = [];

    // 检查游戏次数成就
    if (player.stats.totalGames >= 1 && !achievements.find(a => a.type === 'first_game')) {
      newAchievements.push({
        type: 'first_game',
        ...achievementTemplates.first_game
      });
    }

    if (player.stats.totalGames >= 10 && !achievements.find(a => a.type === 'games_10')) {
      newAchievements.push({
        type: 'games_10',
        ...achievementTemplates.games_10
      });
    }

    if (player.stats.totalGames >= 50 && !achievements.find(a => a.type === 'games_50')) {
      newAchievements.push({
        type: 'games_50',
        ...achievementTemplates.games_50
      });
    }

    if (player.stats.totalGames >= 100 && !achievements.find(a => a.type === 'games_100')) {
      newAchievements.push({
        type: 'games_100',
        ...achievementTemplates.games_100
      });
    }

    // 检查分数成就
    if (player.stats.highestScore >= 1000 && !achievements.find(a => a.type === 'score_1000')) {
      newAchievements.push({
        type: 'score_1000',
        ...achievementTemplates.score_1000
      });
    }

    if (player.stats.highestScore >= 5000 && !achievements.find(a => a.type === 'score_5000')) {
      newAchievements.push({
        type: 'score_5000',
        ...achievementTemplates.score_5000
      });
    }

    if (player.stats.highestScore >= 10000 && !achievements.find(a => a.type === 'score_10000')) {
      newAchievements.push({
        type: 'score_10000',
        ...achievementTemplates.score_10000
      });
    }

    if (player.stats.highestScore >= 50000 && !achievements.find(a => a.type === 'score_50000')) {
      newAchievements.push({
        type: 'score_50000',
        ...achievementTemplates.score_50000
      });
    }

    // 检查消行成就
    if (player.stats.totalLines >= 100 && !achievements.find(a => a.type === 'lines_100')) {
      newAchievements.push({
        type: 'lines_100',
        ...achievementTemplates.lines_100
      });
    }

    if (player.stats.totalLines >= 500 && !achievements.find(a => a.type === 'lines_500')) {
      newAchievements.push({
        type: 'lines_500',
        ...achievementTemplates.lines_500
      });
    }

    // 检查是否有过一次消除4行的记录
    const hasTetris = await Game.findOne({
      playerId: player._id,
      'details.lineClears.tetris': { $gt: 0 }
    });

    if (hasTetris && !achievements.find(a => a.type === 'tetris')) {
      newAchievements.push({
        type: 'tetris',
        ...achievementTemplates.tetris
      });
    }

    // 如果有新成就，添加到数据库
    if (newAchievements.length > 0) {
      await player.addAchievement(newAchievements[0]);
      achievements.push(...newAchievements);
    }

    // 按获得时间排序
    achievements.sort((a, b) => new Date(b.achievedAt) - new Date(a.achievedAt));

    const achievementData = {
      playerId: player._id,
      username: player.username,
      achievements,
      totalAchievements: achievements.length,
      achievementTemplates: Object.keys(achievementTemplates).length,
      completionRate: Math.round((achievements.length / Object.keys(achievementTemplates).length) * 100)
    };

    return res.success(achievementData, '获取成就成功');
  })
);

/**
 * @route   GET /players/ranking
 * @desc    获取玩家排名列表
 * @access  Public
 */
router.get('/ranking',
  validatePagination,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 50, gameMode = 'classic' } = req.query;

    // 获取按最高分排名的玩家
    const players = await Player.find({
      isActive: true,
      'stats.highestScore': { $gt: 0 }
    })
    .sort({ 'stats.highestScore': -1 })
    .limit(parseInt(limit))
    .skip((parseInt(page) - 1) * parseInt(limit))
    .select('username avatar stats.highestScore stats.totalGames stats.totalLines createdAt')
    .lean();

    const total = await Player.countDocuments({
      isActive: true,
      'stats.highestScore': { $gt: 0 }
    });

    // 为每个玩家添加排名
    const rankedPlayers = players.map((player, index) => ({
      rank: (parseInt(page) - 1) * parseInt(limit) + index + 1,
      username: player.username,
      avatar: player.avatar,
      highestScore: player.stats.highestScore,
      totalGames: player.stats.totalGames,
      totalLines: player.stats.totalLines,
      playerLevel: player.totalGames < 5 ? '新手' :
                   player.totalGames < 20 ? '初级' :
                   player.totalGames < 50 ? '中级' :
                   player.totalGames < 100 ? '高级' : '大师',
      joinDate: player.createdAt
    }));

    return res.paginated(rankedPlayers, {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: parseInt(page) * parseInt(limit) < total,
      hasPrev: parseInt(page) > 1
    }, '获取玩家排名成功');
  })
);

module.exports = router;