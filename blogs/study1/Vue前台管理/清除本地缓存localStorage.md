---
location: China
title: 清除Vue本地缓存localStorage
date: 2022-03-01

tags:
  - vue
categories:
  - 前端 Front-end
---

#### 清除Vue本地缓存localStorage

> vue关闭浏览器窗口或者重启时清除localStorage数据示例

如果是用vue做的单页面程序的时候，将监听的方法放在App.vue是最灵活的。

```js
mounted(){
  // 关闭浏览器窗口的时候清空浏览器缓存在localStorage的数据
  window.onbeforeunload = function (e) {
    var storage = window.localStorage;
    storage.clear();
  }
}
```

如果是多页面的程序的话，在每一个页面同理只要在mounted方法中，注册这个事件即可。

这样就实现了项目关闭浏览器窗口或者重启清除本次的localStorage。