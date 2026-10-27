---
title: mybatis-plus简单增删查改
date: 2022-01-29
tags:
  - java
categories:
  - 后端 Back-end
---

#### mybatis-plus增删查改

[MyBatis-Plus (opens new window)](https://github.com/baomidou/mybatis-plus)（简称 MP）是一个 [MyBatis (opens new window)](https://www.mybatis.org/mybatis-3/)的增强工具，在 MyBatis 的基础上只做增强不做改变，为简化开发、提高效率而生。

> 引入依赖

```xml
 <dependency>
            <groupId>com.baomidou</groupId>
            <artifactId>mybatis-plus-boot-starter</artifactId>
            <version>3.5.0</version>
        </dependency>
```

在config软件包下新建 MybatisPlusConfig类

```java
package com.example.test.config;

import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@MapperScan("com.example.test.mapper")
public class MybatisPlusConfig {
    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor interceptor = new MybatisPlusInterceptor();
        interceptor.addInnerInterceptor(new PaginationInnerInterceptor(DbType.MYSQL));
        return interceptor;
    }
}
```

实体类

```java
@Data
@TableName(value = "time")//与mysql表中对应
public class Time {
    @TableId(type = IdType.AUTO)//自增
    private Integer id;
    private String username;
    @JsonIgnore //忽略传入前台的密码
    private String password;
    @TableField(value = "create_time")//若不使用@TableField注解则只能采用驼峰命名法createTime
    private Timestamp createtime;
}
```

mapper

```java
public interface TimeMapper  extends BaseMapper<Time>
```

service更新或新增

```java
public class TimeService extends ServiceImpl<TimeMapper,Time>
{
public boolean saveTime(Time time) {
   return saveOrUpdate(time);
}
}
```

controller

> 查询所有

```java
 @GetMapping
public List<Time> findAll()
    {

        return timeService.list();
    }
```

> 删除

```java
@DeleteMapping("/{id}")
public boolean delete(@PathVariable Integer id)
{
  //  return timeMapper.deleteById(id);
    return timeService.removeById(id);
}
```

> 更新或新增

```java
@PostMapping
public  boolean save(@RequestBody Time time)
{
    //更新或新增
    return timeService.saveTime(time);
}
```

> 分页查询mybatis-plus框架

```java
    //分页查询mybatis-plus框架
public IPage<Time> findPage(@RequestParam Integer pageNum,
                                    @RequestParam Integer pageSize,
                                    @RequestParam(defaultValue = "") String username)
{
    IPage<Time> page=new Page<>(pageNum,pageSize);//IPage传入当前页数和当前页大小
  QueryWrapper queryWrapper=  new QueryWrapper<>();
  queryWrapper.like("username",username);//QueryWrapper写条件模糊查询
  return timeService.page(page,queryWrapper);
}
```
