---
title: vuepress简易搭建
date: 2022-01-16
tags:
  - vue
categories:
  - 工具 Tool
---

---

---

---

npm install
​---

---

::: tip

Vuepress 是 Vue 作者尤雨溪开发的文档工具

:::

<!-- more -->****

###### 关于 Vuepress

> [vuepress 官方文档](https://vuepress-theme-reco.recoluan.com/)

VuePress 会为每个页面预渲染生成静态的 HTML

###### 环境搭建

首先要有 node.js 环境

> [node 官网](https://nodejs.org/zh-cn/)

下载后 win+r 输入 node -v 返回版本信息即安装成功

更新 npm 命令（安装 node 后即可使用 npm 命令）

> npm install npm -g

###### 创建工程

```
---
# 安装vuepress

npm install vuepress -g

---
```

```
---


基本架构
├─ docs
│  ├─ README.md
│  └─ .vuepress
│     └─ config.js
└─ package.json

---
```

之后 npm run dev 即可
