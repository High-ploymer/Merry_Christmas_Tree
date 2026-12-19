#!/bin/bash
set -e

echo "🖼️  同步更新 3D 拍立得缩略图 (macOS)..."
if command -v sips >/dev/null 2>&1; then
  npm run thumbs
fi

echo "📦 本地验证构建项目..."
npm run build

echo "📝 提交代码更改到 Git..."
git add .
git commit -m "Update: $(date '+%Y-%m-%d %H:%M:%S')" || echo "没有新的更改需要提交"

echo "⬆️  推送到 GitHub 远程仓库 (origin/main)..."
git push origin main

if command -v vercel >/dev/null 2>&1; then
  echo "🚀 同步部署到 Vercel 生产环境..."
  PROXY_URL=$(git config --get http.proxy || true)
  if [ -n "$PROXY_URL" ]; then
    HTTPS_PROXY="$PROXY_URL" HTTP_PROXY="$PROXY_URL" vercel deploy --prod --yes --archive=tgz
  else
    vercel deploy --prod --yes --archive=tgz
  fi
else
  echo "💡 未检测到本地 vercel CLI，GitHub 推送后 Vercel 将自动触发线上构建。"
fi

echo "✅ 仓库与线上站点同步完成！"
