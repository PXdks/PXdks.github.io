---
title: VueRouter导航守卫
date: 2022-01-18
tags:
  - vue
categories:
  - 前端 Front-end
---

# 导航守卫

`VueRouter`路径正在发生变化

使用`router.beforeEach`注册一个全局前置守卫

```js
const router = new VueRouter({ ... })

router.beforeEach((to, from, next) => {
  // ...
})
```

- **`to: Route`**: 即将要进入的目标 [路由对象。](https://router.vuejs.org/zh/api/#路由对象)`to.path='/'`
- **`from: Route`**: 当前导航正要离开的路由。
- **`next: `**: 进行跳转路由，一般的语法为`next({path:'/'});`

> 利用`router.beforeEach`可以很好的解决路由跳转条件的功能

例如在登录系统中结合缓存`sessionStorage`判断是否登录成功进行跳转。

以下是一个`VueRouter`实例

```js
router.beforeEach((to, from, next) => {
  let isLogin = sessionStorage.getItem("isLogin");
  if (to.path === "/Logout") {
    sessionStorage.clear();
    next({ path: "/Login" });
  } else if (to.path === "/Login") {
    console.log(isLogin);
    if (isLogin != null) {
      next({ path: "/Main" });
    }
    next();
  }
  next();
});
```

在前端`Login.vue`写上`sessionStorage.setItem("isLogin",'true');`

只有登录成功才能随意切换路由，否则强制进行跳转到相应界面。

更多路由守卫可查看官方文档[路由导航守卫](https://router.vuejs.org/zh/guide/advanced/navigation-guards.html)。
