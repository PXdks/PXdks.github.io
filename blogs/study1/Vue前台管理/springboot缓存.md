---
title: springboot缓存
date: 2022-06-16
tags:
  - vue
  - java
categories:
  - 前端 Front-end
---

#### springboot缓存

**引入依赖**

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-cache</artifactId>
</dependency>
```

在项目的启动类加入注解@EnableCaching

在需要加入springboot缓存的接口加入

```java
  @Cacheable(value = "files",key = "'findAll'")
//    也可以自定义名字‘findAll’
```

这样在每次刷新就不会重新请求数据库

删除的接口写上

```
@CacheEvict(value = "flies",key = "'findAll'")
```

更新的接口写上

```
@CachePut(value = "files", key = "'findAll'")
```