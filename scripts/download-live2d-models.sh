#!/bin/bash

# Live2D 免费模型下载脚本
# 自动下载 Live2D 官方示例模型

set -e

MODELS_DIR="$(dirname "$0")/../../public/models"
TEMP_DIR="/tmp/live2d-models"

echo "🎭 Live2D 模型下载脚本"
echo "======================"

# 创建目录
mkdir -p "$MODELS_DIR"
mkdir -p "$TEMP_DIR"

cd "$TEMP_DIR"

# 下载 Live2D Web SDK 示例（包含免费模型）
echo "📦 下载 Live2D 官方示例..."
SDK_URL="https://cubism.live2d.com/sdk-web/cubismwebsdk/Core/CubismWebSDKCore_5_0_0.zip"

if command -v curl &> /dev/null; then
    curl -L -o cubism-sdk.zip "$SDK_URL" 2>/dev/null || echo "⚠️ 下载失败，请手动下载"
elif command -v wget &> /dev/null; then
    wget -O cubism-sdk.zip "$SDK_URL" 2>/dev/null || echo "⚠️ 下载失败，请手动下载"
else
    echo "❌ 需要 curl 或 wget 来下载模型"
    exit 1
fi

# 解压
if [ -f "cubism-sdk.zip" ]; then
    echo "📂 解压模型文件..."
    unzip -q cubism-sdk.zip -d cubism-sdk 2>/dev/null || echo "⚠️ 解压失败"
    
    # 复制模型文件
    if [ -d "cubism-sdk/Samples/Resources" ]; then
        echo "📋 复制模型到项目..."
        cp -r cubism-sdk/Samples/Resources/* "$MODELS_DIR/" 2>/dev/null || echo "⚠️ 复制失败"
        echo "✅ 模型复制完成"
    else
        echo "⚠️ 未找到模型文件夹，请手动检查"
    fi
else
    echo "⚠️ 下载文件不存在，请手动下载 Live2D SDK"
fi

# 清理
rm -rf "$TEMP_DIR"

echo ""
echo "✨ 完成！"
echo "模型已保存到: $MODELS_DIR"
echo ""
echo "📖 使用说明："
echo "   1. 检查 public/models/ 目录是否有模型文件"
echo "   2. 在代码中引用: \u003cLive2DViewer modelPath='/models/haru/haru_greeter_t03.model3.json' /\u003e"
echo ""
echo "🔗 更多免费模型："
echo "   - https://nizimalive.com/ (官方免费模型)"
echo "   - https://booth.pm/ (创作者模型)"
echo "   - https://www.live2d.com/download/sample-data/"
