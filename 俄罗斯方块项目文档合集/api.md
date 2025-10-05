# API接口对接文档

## 基础配置

### API根地址
```
DEV环境: http://localhost:3000/api/v1
PROD环境: [待填写devbox公网地址]/api/v1
```

### 请求头配置
```javascript
{
  "Content-Type": "application/json",
  "Authorization": "Bearer [token]" // 可选，用于需要认证的接口
}
```

### 响应格式
所有API响应都采用统一格式：
```javascript
{
  "code": 200,           // 状态码
  "success": true,       // 是否成功
  "message": "操作成功",  // 响应消息
  "data": {},            // 响应数据
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 游戏功能接口

### 1. 开始游戏
- **接口地址**: `POST /games/start`
- **说明**: 创建新的游戏会话，返回唯一的游戏会话ID
- **请求参数**:
```javascript
{
  "playerId": "string",     // 玩家ID (可选，登录用户提供)
  "gameMode": "classic",    // 游戏模式：'classic'|'timed'|'custom'
  "playerName": "玩家名称"   // 玩家名称 (匿名玩家必填)
}
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "游戏开始",
  "data": {
    "sessionId": "game_1704067200000_abc123def456",
    "startTime": "2024-01-01T00:00:00.000Z"
  }
}
```

### 2. 结束游戏
- **接口地址**: `POST /games/end`
- **说明**: 记录游戏结束数据，更新排行榜和玩家统计
- **请求参数**:
```javascript
{
  "sessionId": "game_1704067200000_abc123def456", // 游戏会话ID
  "score": 5800,                    // 最终分数
  "level": 8,                       // 最终等级
  "lines": 87,                      // 消除行数
  "playTime": 300,                  // 游戏时长(秒)
  "isCompleted": true,              // 是否正常结束
  "details": {                      // 详细数据(可选)
    "piecesPlaced": 145,            // 放置的方块数
    "piecesByType": {               // 各类型方块统计
      "I": 20, "O": 25, "T": 18, "S": 15, "Z": 12, "J": 28, "L": 27
    },
    "lineClears": {                 // 消除行数统计
      "single": 65, "double": 15, "triple": 5, "tetris": 2
    },
    "maxCombo": 3,                  // 最大连击
    "actions": {                    // 操作统计
      "moves": 450,                 // 移动次数
      "rotations": 120,             // 旋转次数
      "softDrops": 280,             // 软降次数
      "hardDrops": 15               // 硬降次数
    }
  }
}
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "游戏记录保存成功",
  "data": {
    "gameId": "65a1b2c3d4e5f6789012345",
    "rank": 15,                    // 当前排名
    "isNewRecord": true            // 是否为新纪录
  }
}
```

### 3. 获取游戏详情
- **接口地址**: `GET /games/:sessionId`
- **说明**: 获取指定游戏会话的详细信息
- **请求参数**: URL路径参数 `sessionId`
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取游戏信息成功",
  "data": {
    "sessionId": "game_1704067200000_abc123def456",
    "playerName": "玩家名称",
    "score": 5800,
    "level": 8,
    "lines": 87,
    "playTime": 300,
    "gameMode": "classic",
    "startTime": "2024-01-01T00:00:00.000Z",
    "endTime": "2024-01-01T00:05:00.000Z",
    "isCompleted": true,
    "details": {
      "piecesPlaced": 145,
      "piecesByType": {
        "I": 20, "O": 25, "T": 18, "S": 15, "Z": 12, "J": 28, "L": 27
      }
    }
  }
}
```

## 排行榜接口

### 1. 获取排行榜
- **接口地址**: `GET /leaderboard`
- **说明**: 获取指定模式的排行榜数据
- **请求参数**:
```javascript
Query Parameters:
- gameMode: "classic"          // 游戏模式 (默认: classic)
- limit: 10                    // 返回数量 (默认: 10, 最大: 100)
- offset: 0                    // 偏移量 (默认: 0)
- timeRange: "all"             // 时间范围 (today|week|month|all)
- includeAnonymous: true       // 是否包含匿名玩家 (默认: true)
- playerId: "string"           // 特定玩家ID (可选)
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取排行榜成功",
  "data": {
    "total": 1250,              // 总记录数
    "leaderboard": [
      {
        "rank": 1,              // 排名
        "playerName": "高手玩家",
        "player": {             // 玩家信息 (如果是注册用户)
          "_id": "65a1b2c3d4e5f6789012345",
          "username": "高手玩家",
          "avatar": "https://example.com/avatar.jpg"
        },
        "score": 15800,
        "level": 15,
        "lines": 156,
        "playTime": 480,
        "gameMode": "classic",
        "achievedAt": "2024-01-01T00:00:00.000Z",
        "isAnonymous": false,
        "rating": 95,            // 综合评分
        "grade": "SS",           // 等级评定
        "isNewRecord": true,     // 是否为新纪录
        "rankChange": 0,         // 排名变化
        "rankChangeDisplay": "—", // 排名变化显示
        "isWeeklyBest": true,    // 是否本周最佳
        "isMonthlyBest": false,  // 是否本月最佳
        "isAllTimeBest": false   // 是否历史最佳
      }
    ],
    "playerRank": {             // 如果查询了特定玩家
      "rank": 15,
      "bestScore": 5800,
      "bestRecord": {
        "score": 5800,
        "level": 8,
        "lines": 87
      }
    }
  }
}
```

### 2. 获取玩家最佳成绩
- **接口地址**: `GET /leaderboard/player/:playerId/best`
- **说明**: 获取指定玩家在各游戏模式下的最佳成绩
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取玩家最佳成绩成功",
  "data": {
    "playerId": "65a1b2c3d4e5f6789012345",
    "username": "测试玩家",
    "isGuest": false,
    "bestScores": {
      "classic": {
        "rank": 15,
        "bestScore": 5800,
        "bestRecord": {
          "score": 5800,
          "level": 8,
          "lines": 87,
          "playTime": 300,
          "achievedAt": "2024-01-01T00:00:00.000Z"
        },
        "recentGames": [
          {
            "score": 5800,
            "level": 8,
            "lines": 87,
            "playTime": 300,
            "createdAt": "2024-01-01T00:00:00.000Z"
          }
        ]
      },
      "timed": {
        "rank": 23,
        "bestScore": 3200,
        "bestRecord": { /* ... */ },
        "recentGames": [ /* ... */ ]
      },
      "custom": {
        "rank": null,
        "bestScore": 0,
        "bestRecord": null,
        "recentGames": []
      }
    },
    "overallStats": {
      "totalGames": 25,
      "totalPlayTime": 1200,
      "highestScore": 5800,
      "averageScore": 2340,
      "totalLines": 456,
      "favoriteGameMode": "classic",
      "achievements": [
        {
          "type": "score_5000",
          "name": "初级玩家",
          "description": "单局得分超过5000分",
          "icon": "⭐",
          "achievedAt": "2024-01-01T00:00:00.000Z"
        }
      ],
      "playerLevel": "初级",
      "isNewPlayer": false
    }
  }
}
```

### 3. 搜索玩家
- **接口地址**: `GET /leaderboard/search`
- **说明**: 在排行榜中搜索玩家
- **请求参数**:
```javascript
Query Parameters:
- q: "搜索关键词"               // 搜索关键词 (至少2个字符)
- gameMode: "classic"          // 游戏模式 (默认: classic)
- limit: 10                    // 返回数量 (默认: 10)
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "搜索完成",
  "data": [
    {
      "rank": 15,
      "playerName": "测试玩家",
      "player": {
        "_id": "65a1b2c3d4e5f6789012345",
        "username": "测试玩家",
        "avatar": null
      },
      "score": 5800,
      "level": 8,
      "lines": 87,
      "gameMode": "classic",
      "achievedAt": "2024-01-01T00:00:00.000Z",
      "grade": "A"
    }
  ]
}
```

## 统计数据接口

### 1. 获取全局统计
- **接口地址**: `GET /games/stats/global`
- **说明**: 获取游戏的全局统计数据
- **请求参数**:
```javascript
Query Parameters:
- gameMode: "classic"          // 游戏模式 (可选)
- timeRange: "all"             // 时间范围 (today|week|month|all)
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取统计数据成功",
  "data": {
    "totalGames": 15420,        // 总游戏次数
    "totalPlayers": 3256,       // 总玩家数
    "averageScore": 2450,       // 平均分数
    "highestScore": 28900,      // 历史最高分
    "totalPlayTime": 768400,    // 总游戏时长(秒)
    "averagePlayTime": 49,      // 平均游戏时长(秒)
    "totalLines": 124580,       // 总消除行数
    "averageLines": 8,          // 平均消除行数
    "gamesToday": 156,          // 今日游戏数
    "activePlayers": 892,       // 活跃玩家数(7天内)
    "popularGameMode": "classic", // 最受欢迎模式
    "statsByMode": [            // 各模式统计
      {
        "mode": "classic",
        "games": 10280,
        "avgScore": 2800,
        "highestScore": 28900
      },
      {
        "mode": "timed",
        "games": 3540,
        "avgScore": 1650,
        "highestScore": 8900
      },
      {
        "mode": "custom",
        "games": 1600,
        "avgScore": 1980,
        "highestScore": 12400
      }
    ],
    "leaderboardDistribution": {
      "totalRecords": 1250,
      "totalPlayers": 856,
      "averageScore": 3200,
      "highestScore": 28900,
      "averageRating": 65,
      "gradeDistribution": {
        "C": 450, "B": 320, "A": 280, "S": 150, "SS": 50
      }
    }
  }
}
```

### 2. 获取玩家统计
- **接口地址**: `GET /games/stats/player/:playerId`
- **说明**: 获取指定玩家的详细统计数据
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取统计数据成功",
  "data": {
    "playerId": "65a1b2c3d4e5f6789012345",
    "username": "测试玩家",
    "isGuest": false,
    "stats": {
      "totalGames": 25,
      "totalPlayTime": 1200,
      "highestScore": 5800,
      "averageScore": 2340,
      "totalLines": 456,
      "favoriteGameMode": "classic",
      "achievements": [
        {
          "type": "first_game",
          "name": "初次游戏",
          "description": "完成第一局游戏",
          "icon": "🎮",
          "achievedAt": "2024-01-01T00:00:00.000Z"
        }
      ]
    },
    "bestScores": [
      {
        "score": 5800,
        "level": 8,
        "lines": 87,
        "playTime": 300,
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "ranks": {
      "classic": 15,
      "timed": 23,
      "custom": 45
    },
    "achievements": [ /* 成就列表 */ ],
    "recentPerformance": [
      {
        "date": "2024-01-01",
        "games": 3,
        "avgScore": 2500,
        "bestScore": 5800
      }
    ],
    "playerLevel": "初级",
    "isNewPlayer": false
  }
}
```

## 玩家管理接口

### 1. 玩家注册
- **接口地址**: `POST /players/register`
- **说明**: 注册新玩家账户
- **请求参数**:
```javascript
{
  "username": "testplayer",     // 用户名 (3-20字符，字母数字)
  "email": "test@example.com",  // 邮箱 (可选)
  "password": "password123"     // 密码 (6-50字符，包含字母和数字)
}
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "注册成功",
  "data": {
    "playerId": "65a1b2c3d4e5f6789012345",
    "username": "testplayer",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2. 玩家登录
- **接口地址**: `POST /players/login`
- **说明**: 玩家登录，返回JWT token
- **请求参数**:
```javascript
{
  "username": "testplayer",     // 用户名或邮箱
  "password": "password123"     // 密码
}
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "登录成功",
  "data": {
    "playerId": "65a1b2c3d4e5f6789012345",
    "username": "testplayer",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 3. 获取玩家信息
- **接口地址**: `GET /players/profile`
- **说明**: 获取当前登录玩家的详细信息
- **请求头**: `Authorization: Bearer [token]`
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "获取玩家信息成功",
  "data": {
    "_id": "65a1b2c3d4e5f6789012345",
    "username": "testplayer",
    "email": "test@example.com",
    "avatar": null,
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "lastLoginAt": "2024-01-01T12:00:00.000Z",
    "stats": {
      "totalGames": 25,
      "totalPlayTime": 1200,
      "highestScore": 5800,
      "averageScore": 2340,
      "totalLines": 456,
      "favoriteGameMode": "classic"
    },
    "preferences": {
      "soundEnabled": true,
      "musicEnabled": true,
      "difficulty": "normal",
      "theme": "classic",
      "controls": {
        "moveLeft": "ArrowLeft",
        "moveRight": "ArrowRight",
        "rotate": "ArrowUp",
        "softDrop": "ArrowDown",
        "hardDrop": " ",
        "pause": "p"
      }
    },
    "ranks": {
      "classic": 15,
      "timed": 23,
      "custom": 45
    },
    "playerLevel": "初级",
    "isNewPlayer": false
  }
}
```

### 4. 更新玩家信息
- **接口地址**: `PUT /players/profile`
- **说明**: 更新当前登录玩家的信息
- **请求头**: `Authorization: Bearer [token]`
- **请求参数**:
```javascript
{
  "username": "newusername",     // 新用户名 (可选)
  "email": "new@example.com",   // 新邮箱 (可选)
  "avatar": "https://example.com/avatar.jpg", // 头像URL (可选)
  "preferences": {              // 偏好设置 (可选)
    "soundEnabled": false,
    "musicEnabled": true,
    "difficulty": "hard",
    "theme": "modern"
  }
}
```
- **成功返回**:
```javascript
{
  "code": 200,
  "success": true,
  "message": "信息更新成功",
  "data": {
    // 更新后的完整玩家信息
  }
}
```

## 前端集成示例

### 1. 基础API调用封装

```javascript
class TetrisAPI {
  constructor(baseURL = 'http://localhost:3000/api/v1') {
    this.baseURL = baseURL;
    this.token = localStorage.getItem('tetris_token') || null;
  }

  // 设置认证token
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('tetris_token', token);
    } else {
      localStorage.removeItem('tetris_token');
    }
  }

  // 基础请求方法
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    // 添加认证头
    if (this.token) {
      config.headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || '请求失败');
      }

      return data;
    } catch (error) {
      console.error('API请求失败:', error);
      throw error;
    }
  }

  // 开始游戏
  async startGame(gameMode = 'classic', playerName = '匿名玩家') {
    return this.request('/games/start', {
      method: 'POST',
      body: JSON.stringify({
        gameMode,
        playerName: this.token ? undefined : playerName
      })
    });
  }

  // 结束游戏
  async endGame(sessionId, gameData) {
    return this.request('/games/end', {
      method: 'POST',
      body: JSON.stringify({
        sessionId,
        ...gameData
      })
    });
  }

  // 获取排行榜
  async getLeaderboard(options = {}) {
    const params = new URLSearchParams(options);
    return this.request(`/leaderboard?${params}`);
  }

  // 玩家注册
  async register(userData) {
    return this.request('/players/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  }

  // 玩家登录
  async login(credentials) {
    const response = await this.request('/players/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });

    if (response.data.token) {
      this.setToken(response.data.token);
    }

    return response;
  }

  // 获取玩家信息
  async getPlayerProfile() {
    return this.request('/players/profile');
  }
}

// 创建全局API实例
const api = new TetrisAPI();
```

### 2. 游戏集成示例

```javascript
class TetrisGameWithAPI {
  constructor() {
    this.api = new TetrisAPI();
    this.gameSession = null;
    this.player = null;

    this.init();
  }

  async init() {
    // 检查是否已登录
    const token = localStorage.getItem('tetris_token');
    if (token) {
      this.api.setToken(token);
      try {
        const profile = await this.api.getPlayerProfile();
        this.player = profile.data;
      } catch (error) {
        // Token可能已过期，清除
        this.api.setToken(null);
      }
    }
  }

  // 开始游戏
  async startGame(gameMode = 'classic') {
    try {
      const playerName = this.player ? this.player.username : `匿名玩家${Math.floor(Math.random() * 10000)}`;
      const response = await this.api.startGame(gameMode, playerName);

      this.gameSession = response.data;
      console.log('游戏开始:', this.gameSession);

      return this.gameSession;
    } catch (error) {
      console.error('开始游戏失败:', error);
      this.showError('开始游戏失败: ' + error.message);
    }
  }

  // 结束游戏
  async endGame(score, level, lines, playTime) {
    if (!this.gameSession) {
      console.error('没有活跃的游戏会话');
      return;
    }

    try {
      const gameData = {
        sessionId: this.gameSession.sessionId,
        score,
        level,
        lines,
        playTime,
        isCompleted: true,
        details: this.collectGameDetails()
      };

      const response = await this.api.endGame(gameData);
      console.log('游戏结束:', response.data);

      // 显示结果
      this.showGameResults(response.data);

      // 清理会话
      this.gameSession = null;

      return response.data;
    } catch (error) {
      console.error('结束游戏失败:', error);
      this.showError('保存游戏结果失败: ' + error.message);
    }
  }

  // 收集游戏详细数据
  collectGameDetails() {
    return {
      piecesPlaced: this.game.stats.piecesPlaced,
      piecesByType: this.game.stats.piecesByType,
      lineClears: this.game.stats.lineClears,
      maxCombo: this.game.stats.maxCombo,
      actions: {
        moves: this.game.stats.moves,
        rotations: this.game.stats.rotations,
        softDrops: this.game.stats.softDrops,
        hardDrops: this.game.stats.hardDrops
      }
    };
  }

  // 加载排行榜
  async loadLeaderboard(gameMode = 'classic') {
    try {
      const response = await this.api.getLeaderboard({
        gameMode,
        limit: 10,
        timeRange: 'all'
      });

      this.displayLeaderboard(response.data.leaderboard);
      return response.data;
    } catch (error) {
      console.error('加载排行榜失败:', error);
    }
  }

  // 显示游戏结果
  showGameResults(result) {
    const modal = document.getElementById('gameOverModal');
    const finalScore = document.getElementById('finalScore');
    const rankInfo = document.getElementById('rankInfo');

    finalScore.textContent = result.gameId ? `最终分数: ${this.game.score}` : this.game.score;

    if (result.rank) {
      rankInfo.textContent = `当前排名: 第${result.rank}名`;
      rankInfo.style.display = 'block';
    }

    if (result.isNewRecord) {
      const newRecordBadge = document.getElementById('newRecordBadge');
      newRecordBadge.style.display = 'inline-block';
    }

    modal.classList.add('active');
  }

  // 显示排行榜
  displayLeaderboard(leaderboard) {
    const leaderboardElement = document.getElementById('leaderboard');
    leaderboardElement.innerHTML = '';

    leaderboard.forEach((entry, index) => {
      const item = document.createElement('div');
      item.className = 'leaderboard-item';
      item.innerHTML = `
        <div class="rank">${entry.rank}</div>
        <div class="player-name">${entry.playerName}</div>
        <div class="score">${entry.score}</div>
        <div class="level">Lv.${entry.level}</div>
        <div class="lines">${entry.lines}行</div>
      `;
      leaderboardElement.appendChild(item);
    });
  }

  // 错误显示
  showError(message) {
    const errorElement = document.getElementById('errorMessage');
    errorElement.textContent = message;
    errorElement.style.display = 'block';

    setTimeout(() => {
      errorElement.style.display = 'none';
    }, 5000);
  }
}

// 初始化游戏
const tetrisAPI = new TetrisGameWithAPI();
```

### 3. 错误处理示例

```javascript
// 统一错误处理
class APIErrorHandler {
  static handle(error) {
    console.error('API错误:', error);

    let message = '操作失败';

    if (error.message.includes('网络')) {
      message = '网络连接失败，请检查网络设置';
    } else if (error.message.includes('认证')) {
      message = '登录已过期，请重新登录';
      // 清除本地token
      localStorage.removeItem('tetris_token');
      // 跳转到登录页面
      window.location.hash = '#login';
    } else if (error.message.includes('权限')) {
      message = '权限不足，无法执行此操作';
    } else if (error.message.includes('不存在')) {
      message = '请求的资源不存在';
    } else {
      message = error.message;
    }

    // 显示错误提示
    this.showNotification(message, 'error');
  }

  static showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    // 自动消失
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
}

// 在API请求中使用错误处理
api.startGame()
  .then(result => {
    // 处理成功结果
  })
  .catch(error => {
    APIErrorHandler.handle(error);
  });
```

## 常见错误处理

### 错误代码说明
- **400**: 请求参数错误 - 检查请求参数格式和必填字段
- **401**: 未授权 - 需要登录或token已过期
- **403**: 权限不足 - 没有权限执行此操作
- **404**: 资源不存在 - 请求的资源未找到
- **409**: 资源冲突 - 如用户名已存在
- **429**: 请求过于频繁 - 触发限流机制
- **500**: 服务器内部错误 - 服务器处理异常

### 调试建议
1. 使用浏览器开发者工具查看网络请求详情
2. 检查控制台错误日志
3. 验证请求参数格式和必填字段
4. 确认API地址配置正确
5. 检查网络连接状态

---

**注意**: 此文档中的API地址需要根据实际部署环境进行配置。PROD环境的地址将在部署完成后更新。