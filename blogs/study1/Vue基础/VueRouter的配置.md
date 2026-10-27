---
title: VueRouter的配置
date: 2022-01-19
sidebar: auto
tags:
  - vue
categories:
  - 前端 Front-end
---

### VueRouter 的配置

> 起步

可以使用以下命令安装`VueRouter`

```sh
npm install vue-router
```

> 开始

#### 动态 router 配置

在一个 Vue 工程中使用它在.src/router/index.js 写上(若没有则先创建)

```js
import Vue from 'vue'
import VueRouter from 'vue-router'
Vue.use(VueRouter);
const routes = [
{
      // 动态路径参数 以冒号开头
path: '/',
        name: '',
    component: ,
}
]
const router = new VueRouter({
    routes,//使用已经配置好的routes

})

export default router //暴露路由
```

在 main.js 文件中写上

```js
import Vue from "vue";
import VueRouter from "vue-router";
import router from "./router"; //引入router目录下的文件
Vue.use(VueRouter);
new Vue({
  router, //加入router挂载
  render: (h) => h(App),
}).$mount("#app");
```

这样就写好了动态路由匹配。

要在嵌套的出口中渲染组件，需要在 `VueRouter` 的参数中使用 `children` 配置：

例如在一个页面进行多个路由路径跳转

```js
const routes=[
    path: '/main',
    name: 'main',
    component: main,
    children:[ //在你想要路径内写上children 当 /main 匹配成功，
          // user组件 会被渲染在 main组件 的 <router-view> 中
        {
            path:'/user',
            name:'user',
            component:user,
        },]
     ]

```

`children` 配置就是像 `routes` 配置一样的路由配置数组，可以嵌套多层路由。

#### 路由回写

当加入`redirect`属性时，页面进入 path 的路径时会自动跳转至`redirect`的路径

```js
 {
        path:'/',
        name:'Login',
        component: Login,
        redirect: '/Login'
    },
```

#### 更多

更多 VueRouter 的内容可查看官方文档[Vue Router (vuejs.org)](https://router.vuejs.org/zh/)。
