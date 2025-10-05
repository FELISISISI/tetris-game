# 俄罗斯方块游戏 - 简单版 Sealos 部署指南

## 📋 部署准备

### 1. 你需要什么
- Sealos Cloud 账户 (免费注册)
- 电脑 (Windows/Mac/Linux 都行)
- 俄罗斯方块游戏代码 (已准备好)

### 2. 项目结构
```
俄罗斯方块项目/
├── 前端代码/        # 游戏界面
├── 后端代码/        # 游戏服务器
└── Sealos部署指南.md # 本文件
```

## 🚀 快速部署步骤

### 第一步：登录 Sealos Cloud
1. 打开 [sealos.io](https://cloud.sealos.io)
2. 注册/登录你的账户
3. 点击"应用" → "新建应用"

### 第二步：部署后端
1. **应用设置**
   - 应用名称: `tetris-backend`
   - 镜像名: `node:18-alpine`
   - 容器端口: `3000`

2. **环境变量** (点击"添加环境变量")
   ```
   NODE_ENV=production
   PORT=3000
   JWT_SECRET=your-secret-key-123
   MONGODB_URI=mongodb://localhost:27017/tetris_game
   ```

3. **启动命令**
   - 运行命令: `npm install -g pm2`
   - 命令参数: `pm2-runtime start app.js`

4. **资源配置**
   - CPU: 0.5 核
   - 内存: 512 MB
   - 存储: 1 GB

### 第三步：部署前端
1. **应用设置**
   - 应用名称: `tetris-frontend`
   - 镜像名: `nginx:alpine`
   - 容器端口: `80`

2. **启动命令**
   - 运行命令: `nginx`
   - 命令参数: `-g daemon off;`

3. **资源配置**
   - CPU: 0.2 核
   - 内存: 256 MB
   - 存储: 512 MB

### 第四步：部署数据库
1. **应用设置**
   - 应用名称: `tetris-mongo`
   - 镜像名: `mongo:6.0`
   - 容器端口: `27017`

2. **环境变量**
   ```
   MONGO_INITDB_DATABASE=tetris_game
   ```

3. **启动命令**
   - 运行命令: `mongod`
   - 命令参数: `--bind_ip_all`

4. **资源配置**
   - CPU: 0.5 核
   - 内存: 1 GB
   - 存储: 5 GB

### 第五步：配置网络连接
1. 在 Sealos 控制台，确保三个应用在同一个网络中
2. 后端可以通过 `tetris-mongo:27017` 连接数据库

### 第六步：上传代码

**最简单的方法：使用模板部署**
1. 在 Sealos 应用市场搜索"Node.js"或"Nginx"模板
2. 选择模板后直接创建应用
3. 在应用创建后通过终端或在线编辑器修改代码

**方法一：使用 Git 部署**
1. 将代码推送到 GitHub/Gitee
2. 在 Sealos 创建应用时选择"从 Git 仓库部署"
3. 输入你的 Git 仓库地址
4. 选择分支 (通常是 main 或 master)

**方法二：使用在线代码编辑器**
1. 创建应用后，在应用详情页面找到"终端"或"在线编辑"
2. 使用命令行创建文件：
   ```bash
   # 创建后端文件
   mkdir -p /app
   cd /app
   # 在线编辑 package.json 和 app.js
   ```

**方法三：使用配置文件**
1. 创建 `sealos.yaml` 配置文件
2. 在 Sealos 中导入配置文件一键部署

## 🔧 简单配置

### 后端配置文件
创建 `后端代码/app.js`:
```javascript
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

// 中间件
app.use(cors());
app.use(express.json());

// 数据库连接
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tetris_game')
  .then(() => console.log('数据库连接成功'))
  .catch(err => console.log('数据库连接失败', err));

// 简单的路由
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: '游戏服务器正常运行' });
});

app.get('/api/scores', async (req, res) => {
  // 这里添加获取分数的逻辑
  res.json({ scores: [] });
});

app.post('/api/scores', async (req, res) => {
  // 这里添加保存分数的逻辑
  res.json({ message: '分数保存成功' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});
```

### 后端 package.json
创建 `后端代码/package.json`:
```json
{
  "name": "tetris-backend",
  "version": "1.0.0",
  "scripts": {
    "start": "node app.js"
  },
  "dependencies": {
    "express": "^4.18.0",
    "mongoose": "^7.0.0",
    "cors": "^2.8.5"
  }
}
```

## 🎮 访问游戏

### 1. 获取访问地址
- 在 Sealos 控制台找到前端应用
- 复制提供的访问地址
- 在浏览器中打开

### 2. 测试游戏功能
- 打开游戏页面
- 点击"开始游戏"
- 玩几局测试一下
- 检查分数是否能正常保存

## 🔍 常见问题

### 问题1：应用无法启动
**解决方法：**
1. 检查环境变量是否正确
2. 查看应用日志 (在 Sealos 控制台)
3. 确认代码文件已正确上传

### 问题2：数据库连接失败
**解决方法：**
1. 确认数据库应用正在运行
2. 检查网络连接配置
3. 验证连接字符串

### 问题3：前端无法访问后端
**解决方法：**
1. 确认后端应用正在运行
2. 检查 CORS 配置
3. 验证网络设置

## 💡 优化建议

### 1. 性能优化
- 资源用得不够就调小点
- 太卡了就增加资源
- 开启自动扩缩容

### 2. 安全加固
- 使用强密码
- 开启 HTTPS
- 定期更新依赖

### 3. 备份策略
- 定期导出数据库
- 保存重要配置
- 记录修改日志

## 🎉 完成！

恭喜！你的俄罗斯方块游戏已经部署到云端了！

现在你可以：
- 和朋友分享游戏链接
- 查看全球玩家排行榜
- 享受云游戏的乐趣

### 📞 需要帮助？
- 查看 Sealos 官方文档
- 联系 Sealos 技术支持
- 在社区寻求帮助

---

**简单总结：**
1. 登录 Sealos
2. 创建三个应用 (前端+后端+数据库)
3. 上传代码
4. 配置环境变量
5. 开始玩游戏！

就这么简单！🎮✨