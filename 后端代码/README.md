# 俄罗斯方块游戏后端API

这是俄罗斯方块游戏的后端API服务，提供游戏记录、排行榜、玩家管理等核心功能。

## 功能特性

- 🎮 **游戏记录管理** - 完整的游戏数据记录和统计
- 🏆 **排行榜系统** - 多模式、多时间范围的排行榜
- 👤 **玩家系统** - 用户注册、登录、个人资料管理
- 📊 **统计分析** - 详细的游戏数据和玩家统计
- 🔐 **安全认证** - JWT令牌认证和权限管理
- 📝 **完整日志** - 结构化日志记录和错误追踪
- 🚀 **高性能** - 数据库索引优化和缓存机制
- 📦 **易于部署** - Docker支持和云平台部署

## 技术栈

- **后端框架**: Node.js + Express.js
- **数据库**: MongoDB
- **认证**: JWT (JSON Web Tokens)
- **数据验证**: Joi
- **日志**: Winston
- **安全**: Helmet, CORS, 限流中间件
- **部署**: Docker, Node.js

## 快速开始

### 环境要求

- Node.js >= 16.0.0
- MongoDB >= 4.4
- npm >= 8.0.0

### 安装依赖

```bash
npm install
```

### 环境配置

复制环境变量模板文件：

```bash
cp .env.example .env
```

编辑 `.env` 文件，配置必要的环境变量：

```bash
# 服务器配置
NODE_ENV=development
PORT=3000
HOST=localhost

# 数据库配置
MONGODB_URI=mongodb://localhost:27017/tetris_game

# JWT配置
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d

# 其他配置...
```

### 启动数据库

确保MongoDB服务正在运行：

```bash
# 使用Docker启动MongoDB
docker run -d -p 27017:27017 --name mongodb mongo:latest

# 或使用本地MongoDB服务
mongod
```

### 启动应用

开发模式（自动重启）：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

### 验证安装

访问以下URL验证服务是否正常运行：

- API信息: http://localhost:3000/api
- 健康检查: http://localhost:3000/health

## API文档

### 基础信息

- **基础URL**: `http://localhost:3000/api/v1`
- **认证方式**: Bearer Token (可选)
- **数据格式**: JSON

### 主要接口

#### 游戏管理
- `POST /games/start` - 开始新游戏
- `POST /games/end` - 结束游戏并记录结果
- `GET /games/stats/global` - 获取全局游戏统计
- `GET /games/stats/player/:playerId` - 获取玩家统计

#### 排行榜
- `GET /leaderboard` - 获取排行榜
- `GET /leaderboard/player/:playerId/best` - 获取玩家最佳成绩
- `GET /leaderboard/stats` - 获取排行榜统计

#### 玩家管理
- `POST /players/register` - 玩家注册
- `POST /players/login` - 玩家登录
- `GET /players/profile` - 获取当前玩家信息
- `PUT /players/profile` - 更新玩家信息

### 示例请求

开始游戏：
```bash
curl -X POST http://localhost:3000/api/v1/games/start \
  -H "Content-Type: application/json" \
  -d '{
    "gameMode": "classic",
    "playerName": "测试玩家"
  }'
```

获取排行榜：
```bash
curl http://localhost:3000/api/v1/leaderboard?gameMode=classic&limit=10
```

## 项目结构

```
后端代码/
├── app.js                     # 应用入口文件
├── package.json               # 项目配置
├── .env.example              # 环境变量模板
├── README.md                 # 项目说明
├── config/                   # 配置文件
│   ├── app.js               # 应用配置
│   └── database.js          # 数据库配置
├── models/                   # 数据模型
│   ├── Player.js            # 玩家模型
│   ├── Game.js              # 游戏记录模型
│   └── Leaderboard.js       # 排行榜模型
├── routes/                   # 路由文件
│   ├── games.js             # 游戏路由
│   ├── leaderboard.js       # 排行榜路由
│   └── players.js           # 玩家路由
├── middleware/               # 中间件
│   ├── auth.js              # 认证中间件
│   ├── validation.js        # 数据验证中间件
│   └── errorHandler.js      # 错误处理中间件
├── utils/                    # 工具函数
│   ├── logger.js            # 日志工具
│   └── response.js          # 响应格式化工具
└── logs/                     # 日志文件目录
    ├── app.log              # 应用日志
    └── error.log            # 错误日志
```

## 开发指南

### 数据模型

#### Player（玩家）
- 用户基本信息（用户名、邮箱、密码）
- 游戏统计（总游戏次数、最高分、平均分等）
- 偏好设置（声音、主题、控制等）
- 成就系统

#### Game（游戏记录）
- 游戏基本信息（分数、等级、消除行数）
- 游戏详细数据（方块统计、操作统计）
- 游戏设置快照
- 时间记录

#### Leaderboard（排行榜）
- 排名信息（分数、等级、时间）
- 排名历史和变化
- 最佳记录标记
- 性能指标

### 中间件

- **认证中间件**: JWT令牌验证和用户身份确认
- **数据验证**: 使用Joi进行请求数据验证
- **错误处理**: 统一的错误处理和响应格式
- **限流控制**: 基于IP的请求频率限制
- **日志记录**: 结构化的请求和错误日志

### 数据库索引

为提高查询性能，已创建以下索引：

```javascript
// Players集合
{ username: 1 } (unique)
{ email: 1 } (unique, sparse)
{ "stats.highestScore": -1 }

// Games集合
{ playerId: 1, score: -1 }
{ gameMode: 1, score: -1 }
{ createdAt: -1 }
{ sessionId: 1 } (unique, sparse)

// Leaderboard集合
{ gameMode: 1, score: -1 }
{ playerId: 1 }
{ achievedAt: -1 }
```

## 部署指南

### Docker部署

1. 构建Docker镜像：
```bash
docker build -t tetris-api .
```

2. 运行容器：
```bash
docker run -d \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e MONGODB_URI=mongodb://host.docker.internal:27017/tetris_game \
  -e JWT_SECRET=your_production_secret \
  --name tetris-api \
  tetris-api
```

### Docker Compose部署

```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongodb:27017/tetris_game
      - JWT_SECRET=your_production_secret
    depends_on:
      - mongodb
    restart: unless-stopped

  mongodb:
    image: mongo:latest
    ports:
      - "27017:27017"
    volumes:
      - mongodb_data:/data/db
    restart: unless-stopped

volumes:
  mongodb_data:
```

### 云平台部署

支持部署到以下云平台：
- Sealos Cloud
- Heroku
- AWS Elastic Beanstalk
- Google Cloud Platform
- Azure App Service

详细部署指南请参考 `Sealos部署指南.md` 文件。

## 监控和维护

### 日志管理

日志文件位置：
- 应用日志: `logs/app.log`
- 错误日志: `logs/error.log`
- 开发模式下输出到控制台

### 性能监控

- 响应时间监控
- 数据库查询性能
- 内存和CPU使用率
- 错误率统计

### 健康检查

访问 `/health` 端点获取服务状态：
- 数据库连接状态
- 内存使用情况
- 服务运行时间

## 测试

### 运行测试

```bash
# 运行所有测试
npm test

# 监视模式运行测试
npm run test:watch

# 生成测试覆盖率报告
npm run test:coverage
```

### 测试覆盖范围

- 单元测试：模型方法、工具函数
- 集成测试：API接口完整流程
- 性能测试：并发请求处理

## 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

### 代码规范

- 使用 ESLint 进行代码检查
- 遵循 JavaScript Standard Style
- 添加适当的注释和文档
- 编写测试用例

## 许可证

本项目采用 MIT 许可证。详情请参阅 [LICENSE](LICENSE) 文件。

## 支持

如有问题或建议，请通过以下方式联系：

- 项目Issues: [GitHub Issues](https://github.com/007tech/tetris-api/issues)
- 邮箱: support@007tech.com
- 文档: [API文档](https://api-docs.example.com)

## 更新日志

### v1.0.0 (2024-01-01)
- 初始版本发布
- 基础游戏记录功能
- 排行榜系统
- 玩家管理功能
- 完整的API文档

---

**007 TECH CO.** - 专业的游戏开发团队