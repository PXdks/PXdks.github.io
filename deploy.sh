#!/usr/bin/env sh

# 确保脚本抛出遇到的错误
set -e

# VuePress 1.x 用的是 webpack 4，在 Node 17+ 下必须开启 legacy provider，
# 否则构建会直接抛 ERR_OSSL_EVP_UNSUPPORTED
export NODE_OPTIONS="${NODE_OPTIONS:-} --openssl-legacy-provider"

# 生成静态文件
npm run build

# 进入生成的文件夹
cd public

# 如果是发布到自定义域名
# echo 'www.yourwebsite.com' > CNAME

git init
git add -A
if ! git diff --cached --quiet; then
  git commit -m 'deploy'
fi

# 如果你想要部署到 https://USERNAME.github.io
git push -f git@github.com:PXdks/PXdks.github.io.git master

# 如果发布到 https://USERNAME.github.io/<REPO>  REPO=github上的项目
# git push -f git@github.com:USERNAME/<REPO>.git master:gh-pages

cd -
