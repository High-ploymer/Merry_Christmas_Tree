#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(git branch --show-current)" != main ]] || ! git diff --cached --quiet; then
  echo "需要在 main 分支运行，请先处理已暂存的改动。"
  exit 1
fi
command -v vercel >/dev/null || { echo "缺少 Vercel CLI，已停止。"; exit 1; }

echo "🖼️  同步更新 3D 拍立得缩略图 (macOS)..."
if command -v sips >/dev/null 2>&1; then
  npm run thumbs
fi

echo "📦 本地验证构建项目..."
npm run build

echo "📝 提交代码更改到 Git..."
# Do not stage machine configuration or unrelated files from the project root.
git add -- .gitignore .vercelignore deploy.sh App.tsx components public utils api index.tsx index.css mobile.css index.html scripts types.ts tailwind.config.js tsconfig.json postcss.config.js vite.config.ts package.json package-lock.json vercel.json
if ! git diff --cached --quiet; then
  git commit -m "Update: $(date '+%Y-%m-%d %H:%M:%S')"
fi

echo "⬆️  推送到 GitHub 远程仓库 (origin/main)..."
git push origin main

echo "🚀 同步部署到 Vercel 生产环境..."
PROXY_URL=$(git config --get http.proxy || true)
if [ -n "$PROXY_URL" ]; then
  HTTPS_PROXY="$PROXY_URL" HTTP_PROXY="$PROXY_URL" vercel deploy --prod --yes --archive=tgz
else
  vercel deploy --prod --yes --archive=tgz
fi
echo "✅ 仓库与线上站点同步完成！"
