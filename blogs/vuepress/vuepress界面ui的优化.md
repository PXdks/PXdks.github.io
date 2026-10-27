---
title: vuepress界面ui美化
date: 2022-01-20

tags:
  - vue
categories:
  - 工具 Tool
---

::: tip

对 vuepress 界面 ui 的美化

:::

<!-- more -->

#### 总体

> 对于要优化的样式统一在`.vuepress/styles/index.styl`里进行修改

##### 顶部导航栏 navbar 透明化

```stylus
div.home-blog>div.hero{
margin:0 ;
}
```

##### 字体颜色(醒目)

```stylus
header.navbar {
 color:#fff;
    background:#00000033;
}
div.nav-item> a.nav-link{
color:#fff;
}
span.title{
color:#fff;
}
a.home-link.router-link-exact-active.router-link-active> span.site-name{
color:#fff;
}
```

##### 标签字体大小

```stylus
i.iconfont{
    font-family: "iconfont" !important;
    font-size: 16px;
    font-style: normal;
    -webkit-font-smoothing: antialiased;
}
```

##### 分组颜色

```stylus
span.category-name{
font-size:20px;
color: #CC3299;
}
```

#### 另外

##### 在首页添加一个上下浮动的小月亮

> 此时找到`.vuepress/theme/components/HomeBlog/index.vue`

首先在 html 模板的<div class="hero"></div>里添加

```html
<ModuleTransition delay="0.01">
  <h4 class="scroll-down"></h4>
</ModuleTransition>
```

然后在 style 模板中添加样式

```css
.scroll-down::after {
  //也可以自己设置喜欢的样式
  content: "";
  position: absolute;
  display: block;
  bottom: -5 rem;
  left: calc(50% - 1.5rem);
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 100%;
  border: 0.75rem solid #f8d86a; //月亮黄
  border-left: none;
  border-top: none;
  transform-origin: 50% 50%;
  transform: rotate(45deg);
  -webkit-animation: shaking 3s infinite;
}
//引入animation动画
@keyframes shaking {
  0% {
    transform: translateY(0.7rem);
  }

  50% {
    transform: translateY(-0.9rem);
  }

  100% {
    transform: translateY(0.7rem);
  }
}
```

**注：**

取消文章内的头顶摘要`.vuepress/styles/index.styl`里加上

```stylus
.page .custom-block.tip{
  display:none;
}//取消
.custom-block.tip{
  padding-left:0.5rem;
}//美观
```



#### 摘要(图片和文字)

文档中 `<!-- more -->` 以上部分会被当作摘要。

```html
//图片在左，文字在右
<div style="display:flex;">
<img src="https://i.bmp.ovh/imgs/2022/03/0f9940ca7db6f5c3.png" style="zoom: 50%;border-radius: 50%;" />

<p style="font-size:18px;font-weight:400;color:#1ba784;margin: 40px;">我想对我的小伙伴说</p>
</div> 
```

***效果***

<img src="https://i.bmp.ovh/imgs/2022/03/6dcedf00fe86a31c.png" style="zoom: 80%;" />

[图库](https://zyj_yida.gitee.io/pic/)里的图片格式应为

```html
::: tip

<div style="display:flex;">
<img src="https://zyj_yida.gitee.io/source/img/indexbg/25.jpg" style="zoom: 10%;" />
<p style="font-size:18px;font-weight:400;color:#1ba784;margin: 40px;">管理系统全局概览</p>
</div>
:::

<!-- more -->
```

**效果**

![](https://i.bmp.ovh/imgs/2022/03/80863ca58bee5f4c.png)
