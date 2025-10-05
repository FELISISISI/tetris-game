# 最简单的 Dockerfile for 俄罗斯方块项目
FROM node:18-alpine

# 设置工作目录
WORKDIR /app

# 复制后端代码
COPY 后端代码/package*.json ./
RUN npm ci --only=production

COPY 后端代码/ ./

# 复制前端代码到 public 目录
COPY 前端代码/ ./public/

# 暴露端口
EXPOSE 3000

# 启动应用
CMD ["npm", "start"]
