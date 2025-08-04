chcp 65001
@echo off
REM 设置UTF-8编码，防止中文乱码

echo 🚀 启动AI简历过滤服务...
echo.

REM 检查Node.js是否安装
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误: 未检测到Node.js，请先安装Node.js
    pause
    exit /b 1
)

REM 检查.env文件是否存在
if not exist ".env" (
    echo ⚠️  警告: 未找到.env文件，正在从env.example复制...
    copy env.example .env
    echo ✅ 已创建.env文件，请编辑该文件配置DeepSeek API密钥
    pause
)

REM 判断 node_modules 是否存在
if not exist "node_modules" (
    echo 📦 未检测到node_modules，正在安装依赖包...
    npm install
) else (
    echo 📦 已检测到node_modules，跳过依赖安装
)

REM 启动服务
echo 🚀 启动服务...
npm run dev

pause 