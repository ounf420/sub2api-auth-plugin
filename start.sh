#!/bin/bash

# Sub2API 聚合登录插件启动脚本

echo "==================================="
echo "  Sub2API 聚合登录插件"
echo "==================================="

# 检查Node.js
if ! command -v node &> /dev/null; then
    echo "错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "错误: 未找到npm，请先安装npm"
    exit 1
fi

# 检查.env文件
if [ ! -f .env ]; then
    echo "警告: 未找到.env文件，正在从示例创建..."
    cp .env.example .env
    echo "请编辑 .env 文件配置您的应用信息"
    echo "特别是 CAIHONG_APPID 和 CAIHONG_APPKEY"
    exit 1
fi

# 安装依赖
echo "正在安装依赖..."
npm install

# 创建数据目录
mkdir -p data

# 启动服务
echo "正在启动服务..."
npm start