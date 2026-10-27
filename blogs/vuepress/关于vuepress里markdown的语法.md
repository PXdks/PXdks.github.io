---
title: 关于vuepress里markdown的语法
date: 2022-01-19
tags:
  - vue
categories:
  - 规范 Standard
---

::: tip

关于 markdown 文档写作。

:::

<!-- more -->****

### 文档写作

## Front Matter

VuePress 提供了对 [YAML front matter (opens new window)](https://jekyllrb.com/docs/frontmatter/)开箱即用的支持:

> 在 markdown 文档的顶部插入一段 yaml 配置代码

一个完整的 `Front Matter` 案例：

```yaml
---
location: China
title: Vue实例的生命周期
date: 2022-01-18
sidebar: auto
sticky: 1
tags:
  - vue
categories:
  - 前端学习
---
```

- 常用变量说明：

  `title` :文章标题，放弃通过一级目录定义标题的方式，改在 `Front Matter` 中定义。

  `date` :文章创建日期，格式 `2019-08-08` 或 `2019-08-08 08:08:08`。

  `sidebar`:是否开启侧边栏。

  `categories` :所属分类。

  `tags` :所属标签。

  `keys`: 所属标签。

  `publish` :文章是否发布。

  `sticky`：文章顶置(若有多个文章则依次)。

另外还有一些`Vuepress` 默认主题的变量例如`prev`, `next`，请移步 [官方文档](https://vuepress-theme-reco.recoluan.com/views/1.x/frontMatter.html)

### 摘要

> 在 markdown 代码中，您将看到注释，注释前面的代码将显示在列表页面上的文章摘要中。

语法为

```yaml
::: tip

想写的内容

:::
<!-- more -->****
```

更多内容可查看官方文档[MarkDown](https://vuepress.vuejs.org/zh/guide/markdown.html)。[1234](https://pan.baidu.com/s/1PUD28q6zA2pwPQclc_kFOQ)
