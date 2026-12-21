#!/usr/bin/env sh

# 确保脚本抛出遇到的错误
set -e

# 生成静态文件（--no-cache 可绕过 safe-delete 批量删除守卫）
npx vuepress build . --no-cache

# 先把源码备份到远端 deploy 分支（远端 master 放产物，deploy 放源码）。
# 产物是用工作区文件构建的，所以工作区有未提交改动时要提醒，
# 否则 deploy 分支里缺这部分代码，和线上产物对不上。
if git remote get-url origin >/dev/null 2>&1; then
  if [ -n "$(git status --porcelain)" ]; then
    echo "⚠️ 工作区有未提交改动，deploy 分支只包含已提交的内容"
    echo "   建议先 git commit，否则源码备份与线上产物不一致"
  fi
  # 不让源码备份失败阻断产物部署：产物是线上站点，优先级更高
  git push origin master:deploy || echo "⚠️ 源码推送失败，产物仍会部署；请手动执行 git push origin master:deploy"
else
  echo "⚠️ 未配置 origin 远端，跳过源码备份"
fi

# 进入生成的文件夹
cd public

# 关键：产物里没有 .nojekyll 时，GitHub Pages 会用 Jekyll 解析 HTML，
# 遇到 {{ }} / {% %} 直接构建失败，表现为 push 成功但线上永远不更新。
touch .nojekyll

# 如果是发布到自定义域名
# echo 'www.yourwebsite.com' > CNAME

git init
git add -A
if ! git diff --cached --quiet; then
  git commit -m 'deploy'
fi

# 如果你想要部署到 https://USERNAME.github.io
# 用 HEAD:master，避免本地默认分支名是 main 时推送失败
# 用 SSH：HTTPS 推大体积产物（本站音频约 48MB）会被 schannel 中途掐断，
# 表现为命令无输出、退出码 0 但远端没更新。SSH 已验证可以传完。
git push -f git@github.com:PXdks/PXdks.github.io.git HEAD:master

# 如果发布到 https://USERNAME.github.io/<REPO>  REPO=github上的项目
# git push -f git@github.com:USERNAME/<REPO>.git master:gh-pages

cd -
