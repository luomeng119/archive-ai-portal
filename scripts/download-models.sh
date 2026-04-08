#!/bin/bash
# Live2D 模型自动化下载脚本
# 长期维护，支持多源下载

set -e

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODELS_DIR="$PROJECT_ROOT/public/models/2d/official"
TEMP_DIR="/tmp/live2d-downloads"

echo "🎭 Live2D 模型自动化下载"
echo "=========================="

mkdir -p "$MODELS_DIR"
mkdir -p "$TEMP_DIR"

cd "$TEMP_DIR"

# 下载 live2d-widget 模型仓库
echo "📦 下载开源模型仓库..."
git clone --depth 1 https://github.com/stevenjoezhang/live2d-widget.git temp-repo 2>/dev/null || {
    echo "⚠️ git clone失败，尝试curl下载..."
    curl -sL https://github.com/stevenjoezhang/live2d-widget/archive/refs/heads/master.tar.gz -o live2d-widget.tar.gz
    tar -xzf live2d-widget.tar.gz
    mv live2d-widget-master temp-repo
}

# 复制模型到项目目录
echo "📂 复制模型文件..."
if [ -d "temp-repo/model" ]; then
    cp -r temp-repo/model/hijiki "$MODELS_DIR/" 2>/dev/null && echo "✅ hijiki (黑猫) 模型已复制"
    cp -r temp-repo/model/tororo "$MODELS_DIR/" 2>/dev/null && echo "✅ tororo (白猫) 模型已复制"
fi

# 清理临时文件
rm -rf "$TEMP_DIR"

echo ""
echo "✨ 完成！模型已保存到: $MODELS_DIR"
echo ""
ls -la "$MODELS_DIR/"