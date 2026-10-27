---
title: springboot
date: 2022-01-23
tags:
  - java
categories:
  - 后端 Back-end
---

#### 依赖

> 在每个spring项目的`pom.xml`都会有spring-boot-starter-parent依赖

```xml
    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>2.6.3</version>
        <relativePath/> <!-- lookup parent from repository -->
    </parent>
```

在spring-boot-starter-parent中定义了各种技术的版本信息，组合了一套最优的技术版本。

在各种starter中，定义了完成该功能需要的坐标合集，其中大部分信息来自于父工程。

#### 配置

一般在`application.properties`里约定进行配置

进行端口的配置

```properties
server.port=8080
```

另外程序识别的优先级：properties>yml>yaml

#### 获取数据

在`application.properties`中写入；并在具体的类中获取

```properties
person.name=abc
person.age=14
```

> @Value注解获取

```java
  @Value("${person.name}")
   private String name;
 System.out.println(name);//在具体的类中输出

```

> @Autowired注入

```java
  @Autowired
   private Environment env;
       System.out.println(env.getProperty("person.name"));
```

> @ConfigurationProperties对象注入

首先先写实体类

```java
@Component
@ConfigurationProperties(prefix = "person")
```

getter()和setter()方法，tostring()方便输入(alt+ins)

Controller类里写上

```java
@Autowired
private Person person;
 System.out.println(person);
```
