# 俄罗斯方块游戏 API 接口详细信息文档

## 项目概述
- **项目名称**: 俄罗斯方块游戏后端API
- **API版本**: v1.0.0
- **基础URL**: `http://localhost:3000/api/v1`
- **认证方式**: JWT Token (可选)

## 技术栈
- **后端框架**: Node.js + Express.js
- **数据库**: MongoDB
- **认证**: JWT (可选)
- **数据验证**: Joi
- **日志**: Winston

## 数据库设计

### 1. 玩家用户表 (players)
```javascript
{
  _id: ObjectId,
  username: String,        // 用户名 (唯一)
  email: String,          // 邮箱 (可选)
  password: String,       // 加密密码 (可选)
  avatar: String,         // 头像URL (可选)
  createdAt: Date,
  updatedAt: Date,
  isActive: Boolean,      // 账户状态
  stats: {
    totalGames: Number,   // 总游戏次数
    totalPlayTime: Number, // 总游戏时间(分钟)
    highestScore: Number, // 最高分数
    averageScore: Number, // 平均分数
    totalLines: Number    // 总消除行数
  }
}
```

### 2. 游戏记录表 (games)
```javascript
{
  _id: ObjectId,
  playerId: ObjectId,     // 玩家ID (可选，匿名用户为null)
  sessionId: String,      // 游戏会话ID
  score: Number,          // 游戏分数
  level: Number,          // 最终等级
  lines: Number,          // 消除行数
  playTime: Number,       // 游戏时长(秒)
  gameMode: String,       // 游戏模式 ('classic', 'timed', 'custom')
  startTime: Date,        // 游戏开始时间
  endTime: Date,          // 游戏结束时间
  ipAddress: String,      // IP地址
  userAgent: String,      // 用户代理
  isCompleted: Boolean,   // 是否正常结束
  createdAt: Date
}
```

### 3. 排行榜表 (leaderboard)
```javascript
{
  _id: ObjectId,
  gameId: ObjectId,       // 关联的游戏记录ID
  playerId: ObjectId,     // 玩家ID (可选)
  playerName: String,     // 玩家名称 (匿名用户显示为"匿名玩家")
  score: Number,          // 分数
  level: Number,          // 等级
  lines: Number,          // 消除行数
  gameMode: String,       // 游戏模式
  playTime: Number,       // 游戏时长
  achievedAt: Date,       // 成就时间
  rank: Number            // 排名 (定期更新)
}
```

### 4. 游戏设置表 (game_settings)
```javascript
{
  _id: ObjectId,
  settingKey: String,     // 设置键名
  settingValue: Mixed,    // 设置值
  description: String,    // 设置描述
  category: String,       // 设置分类
  isPublic: Boolean,      // 是否公开设置
  updatedBy: ObjectId,    // 更新者ID
  updatedAt: Date
}
```

## API接口列表

### 1. 游戏记录接口

#### 1.1 开始游戏记录
- **接口地址**: `POST /games/start`
- **接口描述**: 创建新的游戏会话记录
- **请求参数**:
```javascript
{
  playerId: String,       // 玩家ID (可选)
  gameMode: String,       // 游戏模式 'classic'|'timed'|'custom'
  playerName: String      // 玩家名称 (匿名玩家)
}
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "游戏会话创建成功",
  data: {
    sessionId: "string",  // 游戏会话ID
    startTime: "2024-01-01T00:00:00.000Z"
  }
}
```

#### 1.2 结束游戏记录
- **接口地址**: `POST /games/end`
- **接口描述**: 记录游戏结束数据
- **请求参数**:
```javascript
{
  sessionId: String,      // 游戏会话ID
  score: Number,          // 最终分数
  level: Number,          // 最终等级
  lines: Number,          // 消除行数
  playTime: Number,       // 游戏时长(秒)
  isCompleted: Boolean    // 是否正常结束
}
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "游戏记录保存成功",
  data: {
    gameId: "string",
    rank: Number,         // 当前排名
    isNewRecord: Boolean  // 是否为新纪录
  }
}
```

### 2. 排行榜接口

#### 2.1 获取排行榜
- **接口地址**: `GET /leaderboard`
- **接口描述**: 获取游戏排行榜
- **请求参数**:
```javascript
Query Parameters:
- gameMode: String        // 游戏模式 'classic'|'timed'|'custom' (默认: classic)
- limit: Number          // 返回数量 (默认: 10, 最大: 100)
- offset: Number         // 偏移量 (默认: 0)
- timeRange: String      // 时间范围 'today'|'week'|'month'|'all' (默认: all)
- playerId: String       // 特定玩家排名 (可选)
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取排行榜成功",
  data: {
    total: Number,
    leaderboard: [
      {
        rank: Number,
        playerName: String,
        score: Number,
        level: Number,
        lines: Number,
        playTime: Number,
        achievedAt: String,
        isAnonymous: Boolean
      }
    ],
    playerRank: {         // 如果查询了特定玩家
      rank: Number,
      totalPlayers: Number
    }
  }
}
```

#### 2.2 获取玩家历史最佳
- **接口地址**: `GET /leaderboard/player/:playerId/best`
- **接口描述**: 获取特定玩家的历史最佳成绩
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取玩家最佳成绩成功",
  data: {
    bestScore: {
      score: Number,
      level: Number,
      lines: Number,
      playTime: Number,
      achievedAt: String
    },
    recentGames: [
      {
        score: Number,
        level: Number,
        lines: Number,
        playTime: Number,
        achievedAt: String
      }
    ]
  }
}
```

### 3. 游戏统计接口

#### 3.1 获取总体统计
- **接口地址**: `GET /stats/global`
- **接口描述**: 获取游戏总体统计数据
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取统计成功",
  data: {
    totalGames: Number,
    totalPlayers: Number,
    averageScore: Number,
    highestScore: Number,
    totalPlayTime: Number,
    gamesToday: Number,
    activePlayers: Number,
    popularGameMode: String,
    statsByMode: [
      {
        mode: String,
        games: Number,
        avgScore: Number,
        highestScore: Number
      }
    ]
  }
}
```

#### 3.2 获取玩家统计
- **接口地址**: `GET /stats/player/:playerId`
- **接口描述**: 获取特定玩家的详细统计
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取玩家统计成功",
  data: {
    playerId: String,
    username: String,
    totalGames: Number,
    totalPlayTime: Number,
    highestScore: Number,
    averageScore: Number,
    totalLines: Number,
    favoriteGameMode: String,
    achievements: [
      {
        type: String,     // 成就类型
        name: String,     // 成就名称
        description: String,
        achievedAt: String
      }
    ],
    recentPerformance: [
      {
        date: String,
        games: Number,
        avgScore: Number,
        bestScore: Number
      }
    ]
  }
}
```

### 4. 玩家管理接口 (可选)

#### 4.1 玩家注册
- **接口地址**: `POST /players/register`
- **接口描述**: 注册新玩家账户
- **请求参数**:
```javascript
{
  username: String,       // 用户名 (3-20字符)
  email: String,          // 邮箱 (可选)
  password: String        // 密码 (6-50字符)
}
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "注册成功",
  data: {
    playerId: String,
    username: String,
    token: String,         // JWT Token
    createdAt: String
  }
}
```

#### 4.2 玩家登录
- **接口地址**: `POST /players/login`
- **接口描述**: 玩家登录
- **请求参数**:
```javascript
{
  username: String,       // 用户名或邮箱
  password: String        // 密码
}
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "登录成功",
  data: {
    playerId: String,
    username: String,
    token: String,         // JWT Token
    lastLogin: String
  }
}
```

#### 4.3 获取玩家信息
- **接口地址**: `GET /players/:playerId`
- **接口描述**: 获取玩家基本信息
- **请求头**: `Authorization: Bearer [token]`
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取玩家信息成功",
  data: {
    playerId: String,
    username: String,
    email: String,
    avatar: String,
    createdAt: String,
    stats: {
      totalGames: Number,
      highestScore: Number,
      averageScore: Number,
      totalLines: Number
    }
  }
}
```

### 5. 游戏设置接口

#### 5.1 获取游戏设置
- **接口地址**: `GET /settings`
- **接口描述**: 获取游戏配置设置
- **请求参数**:
```javascript
Query Parameters:
- category: String        // 设置分类 (可选)
- isPublic: Boolean       // 是否公开设置 (默认: true)
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "获取设置成功",
  data: [
    {
      settingKey: String,
      settingValue: Mixed,
      description: String,
      category: String,
      updatedAt: String
    }
  ]
}
```

#### 5.2 更新游戏设置
- **接口地址**: `PUT /settings/:settingKey`
- **接口描述**: 更新游戏设置 (需要管理员权限)
- **请求头**: `Authorization: Bearer [admin_token]`
- **请求参数**:
```javascript
{
  settingValue: Mixed,    // 设置值
  description: String     // 设置描述 (可选)
}
```
- **响应格式**:
```javascript
{
  code: 200,
  message: "设置更新成功",
  data: {
    settingKey: String,
    settingValue: Mixed,
    updatedAt: String
  }
}
```

## 错误码说明

| 错误码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 请求参数错误 |
| 401 | 未授权或Token无效 |
| 403 | 权限不足 |
| 404 | 资源不存在 |
| 409 | 资源冲突 (如用户名已存在) |
| 429 | 请求频率限制 |
| 500 | 服务器内部错误 |

## 数据验证规则

### 玩家数据验证
- username: 3-20字符，只能包含字母、数字、下划线
- email: 有效的邮箱格式 (可选)
- password: 6-50字符，至少包含一个字母和一个数字

### 游戏数据验证
- score: 非负整数，最大值: 9,999,999
- level: 正整数，范围: 1-99
- lines: 非负整数，最大值: 9999
- playTime: 非负整数，最大值: 86,400 (24小时)
- gameMode: 枚举值 ['classic', 'timed', 'custom']

## 中间件说明

### 1. 认证中间件
- 验证JWT Token有效性
- 支持可选认证 (某些接口匿名用户也可访问)

### 2. 数据验证中间件
- 使用Joi进行请求数据验证
- 自动格式化错误响应

### 3. 限流中间件
- 基于IP和用户的请求频率限制
- 防止恶意请求和API滥用

### 4. 日志中间件
- 记录所有API请求和响应
- 错误日志详细记录
- 支持不同级别的日志输出

### 5. CORS中间件
- 支持跨域请求
- 可配置允许的域名和方法

## 性能优化

### 1. 数据库索引
```javascript
// games集合
db.games.createIndex({ "playerId": 1, "score": -1 })
db.games.createIndex({ "gameMode": 1, "score": -1 })
db.games.createIndex({ "createdAt": -1 })

// leaderboard集合
db.leaderboard.createIndex({ "gameMode": 1, "score": -1 })
db.leaderboard.createIndex({ "playerId": 1 })

// players集合
db.players.createIndex({ "username": 1 }, { unique: true })
db.players.createIndex({ "email": 1 }, { unique: true, sparse: true })
```

### 2. 缓存策略
- Redis缓存排行榜数据 (TTL: 5分钟)
- 缓存热门游戏设置
- 玩家统计信息缓存 (TTL: 1小时)

### 3. 分页优化
- 使用基于游标的分页
- 限制单次查询的最大数据量

## 安全措施

### 1. 输入验证
- 严格的数据类型验证
- SQL注入防护
- XSS攻击防护

### 2. 认证安全
- JWT Token过期时间设置
- 密码加密存储 (bcrypt)
- 登录失败次数限制

### 3. API安全
- HTTPS强制使用
- 请求频率限制
- IP白名单 (管理接口)

## 部署配置

### 环境变量
```bash
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://localhost:27017/tetris_game
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
REDIS_URL=redis://localhost:6379
CORS_ORIGIN=http://localhost:3000
LOG_LEVEL=info
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
```

### Docker配置
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 监控和日志

### 1. 健康检查
- `/health` 接口用于服务状态检查
- 数据库连接状态监控
- 内存和CPU使用率监控

### 2. 性能监控
- API响应时间统计
- 数据库查询性能监控
- 错误率统计

### 3. 日志格式
```javascript
{
  timestamp: "2024-01-01T00:00:00.000Z",
  level: "info",
  message: "API请求",
  method: "POST",
  url: "/api/v1/games/start",
  ip: "127.0.0.1",
  userAgent: "Mozilla/5.0...",
  responseTime: 45,
  statusCode: 200,
  error: null
}
```

## 测试用例

### 1. 单元测试
- 数据验证函数测试
- 工具函数测试
- 中间件测试

### 2. 集成测试
- API接口完整流程测试
- 数据库操作测试
- 认证流程测试

### 3. 性能测试
- 并发请求测试
- 数据库性能测试
- 内存泄漏检测

## 版本更新计划

### v1.0.0 (当前版本)
- 基础游戏记录功能
- 排行榜系统
- 基础统计功能

### v1.1.0 (计划中)
- 实时多人游戏模式
- 好友系统
- 成就系统扩展

### v1.2.0 (计划中)
- 游戏录像回放
- 数据分析仪表板
- 移动端API优化