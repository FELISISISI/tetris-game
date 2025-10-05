/**
 * 数据库配置文件
 * 负责MongoDB连接和相关配置
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

class Database {
  constructor() {
    this.connection = null;
    this.isConnected = false;
  }

  /**
   * 连接到MongoDB数据库
   * @param {string} uri - 数据库连接URI
   * @param {Object} options - 连接选项
   */
  async connect(uri, options = {}) {
    if (this.isConnected) {
      logger.warn('数据库已连接，跳过重复连接');
      return this.connection;
    }

    const defaultOptions = {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10, // 连接池最大连接数
      serverSelectionTimeoutMS: 5000, // 服务器选择超时
      socketTimeoutMS: 45000, // Socket超时
      bufferMaxEntries: 0, // 禁用mongoose缓冲
      bufferCommands: false, // 禁用mongoose缓冲命令
      ...options
    };

    try {
      logger.info(`正在连接数据库: ${uri}`);

      this.connection = await mongoose.connect(uri, defaultOptions);
      this.isConnected = true;

      logger.info('数据库连接成功');

      // 监听连接事件
      this.setupEventListeners();

      return this.connection;
    } catch (error) {
      logger.error('数据库连接失败:', error);
      throw error;
    }
  }

  /**
   * 设置数据库事件监听器
   */
  setupEventListeners() {
    const db = mongoose.connection;

    db.on('error', (error) => {
      logger.error('数据库连接错误:', error);
      this.isConnected = false;
    });

    db.on('disconnected', () => {
      logger.warn('数据库连接断开');
      this.isConnected = false;
    });

    db.on('reconnected', () => {
      logger.info('数据库重新连接成功');
      this.isConnected = true;
    });

    // 优雅关闭处理
    process.on('SIGINT', this.gracefulShutdown.bind(this));
    process.on('SIGTERM', this.gracefulShutdown.bind(this));
  }

  /**
   * 优雅关闭数据库连接
   */
  async gracefulShutdown() {
    if (this.connection && this.isConnected) {
      try {
        await mongoose.connection.close();
        logger.info('数据库连接已关闭');
        this.isConnected = false;
      } catch (error) {
        logger.error('关闭数据库连接时发生错误:', error);
      }
    }
  }

  /**
   * 获取连接状态
   */
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name
    };
  }

  /**
   * 断开数据库连接
   */
  async disconnect() {
    if (this.connection) {
      await mongoose.connection.close();
      this.isConnected = false;
      logger.info('数据库连接已断开');
    }
  }

  /**
   * 创建数据库索引
   */
  async createIndexes() {
    try {
      logger.info('开始创建数据库索引...');

      // Players集合索引
      await mongoose.connection.db.collection('players').createIndex(
        { username: 1 },
        { unique: true, background: true }
      );
      await mongoose.connection.db.collection('players').createIndex(
        { email: 1 },
        { unique: true, sparse: true, background: true }
      );
      await mongoose.connection.db.collection('players').createIndex(
        { 'stats.highestScore': -1 },
        { background: true }
      );

      // Games集合索引
      await mongoose.connection.db.collection('games').createIndex(
        { playerId: 1, score: -1 },
        { background: true }
      );
      await mongoose.connection.db.collection('games').createIndex(
        { gameMode: 1, score: -1 },
        { background: true }
      );
      await mongoose.connection.db.collection('games').createIndex(
        { createdAt: -1 },
        { background: true }
      );
      await mongoose.connection.db.collection('games').createIndex(
        { sessionId: 1 },
        { unique: true, sparse: true, background: true }
      );

      // Leaderboard集合索引
      await mongoose.connection.db.collection('leaderboards').createIndex(
        { gameMode: 1, score: -1 },
        { background: true }
      );
      await mongoose.connection.db.collection('leaderboards').createIndex(
        { playerId: 1 },
        { background: true }
      );
      await mongoose.connection.db.collection('leaderboards').createIndex(
        { achievedAt: -1 },
        { background: true }
      );

      // GameSettings集合索引
      await mongoose.connection.db.collection('gamesettings').createIndex(
        { settingKey: 1 },
        { unique: true, background: true }
      );
      await mongoose.connection.db.collection('gamesettings').createIndex(
        { category: 1 },
        { background: true }
      );

      logger.info('数据库索引创建完成');
    } catch (error) {
      logger.error('创建数据库索引失败:', error);
      throw error;
    }
  }

  /**
   * 数据库健康检查
   */
  async healthCheck() {
    try {
      const startTime = Date.now();
      await mongoose.connection.db.admin().ping();
      const responseTime = Date.now() - startTime;

      return {
        status: 'healthy',
        responseTime: `${responseTime}ms`,
        connected: this.isConnected,
        database: mongoose.connection.name,
        host: mongoose.connection.host,
        port: mongoose.connection.port
      };
    } catch (error) {
      logger.error('数据库健康检查失败:', error);
      return {
        status: 'unhealthy',
        error: error.message,
        connected: false
      };
    }
  }

  /**
   * 获取数据库统计信息
   */
  async getStats() {
    try {
      const stats = await mongoose.connection.db.stats();
      return {
        collections: stats.collections,
        dataSize: `${Math.round(stats.dataSize / 1024 / 1024 * 100) / 100}MB`,
        storageSize: `${Math.round(stats.storageSize / 1024 / 1024 * 100) / 100}MB`,
        indexes: stats.indexes,
        indexSize: `${Math.round(stats.indexSize / 1024 / 1024 * 100) / 100}MB`,
        objects: stats.objects
      };
    } catch (error) {
      logger.error('获取数据库统计信息失败:', error);
      throw error;
    }
  }
}

// 创建单例实例
const database = new Database();

module.exports = database;