---
title: mybatis简单增删查改
date: 2022-01-28
tags:
  - java
categories:
  - 后端 Back-end
---

#### springboot 项目+mybatis 的简单增删查改

##### 前期准备工作

> 在 pom.xml 导入 mybatis 依赖

```xml
 <dependency>
            <groupId>org.mybatis.spring.boot</groupId>
            <artifactId>mybatis-spring-boot-starter</artifactId>
            <version>2.2.1</version>
        </dependency>
```

> 数据库连接以及在 mysql 数据库新建一张 time 表

```properties
server.port=8081
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver
spring.datasource.username=root
spring.datasource.password=123456
spring.datasource.url=jdbc:mysql://localhost:3306/springboot-vue?useUnicode=true&characterEncoding=utf-8&allowMultiQueries=true&useJDBCCompliantTimezoneShift=true&serverTimezone=UTC
mybatis.mapper-locations=classpath:mapper/*.xml
mybatis.configuration.log-impl=org.apache.ibatis.logging.stdout.StdOutImpl
```

字段为 id(自增)，username，password，createtime(类型为 timestamp 默认值为 CURRENT_TIMESTAMP，mysql 自动形成当前创建时间)

> lombok 插件

在 entity 类的里面加入@Data 注解可不用再写 setter 和 getter 方法

在 Time 实体类中

```java

@Data
public class Time {
    private Integer id;
    private String username;
    private String password;
    private Timestamp createtime;
}
```

> postman app 的使用

postman 用于方便请求各式各样的 api，[请看详情]([Postman API Platform | Sign Up for Free](https://www.postman.com/))

##### 增删查改

在启动类同级目录下创建 controller 包，新建 TimeController(负责操作)，再创建 mapper 包下新建 TimeMapper(接口)

```java
@RestController //请求controller注解
@RequestMapping("/time")//接口路径
public class TimeController {
    @Autowired //注入字段
    private TimeMapper timeMapper;
    @Autowired
    private TimeService timeService;
    @GetMapping //获取
    public List<Time> index()
    {
    List all= timeMapper.findAll();
        return all;
    }
    @PostMapping //更新或新增的请求
    //@RequestBody注解将json转化为对象格式
    public  Integer save(@RequestBody Time time)
    {
        //更新或新增
        return timeService.save(time);
    }
    @DeleteMapping("/{id}") //删除的请求
    public Integer delete(@PathVariable Integer id)
    {
        return timeMapper.deleteById(id);
    }
}

```

```java
@Mapper //mapper注解
public interface TimeMapper {
    @Select("SELECT *FROM time")//sql语句
    List<Time> findAll();
    @Insert("INSERT INTO time(username,password) VALUES(#{username},#{password})")
    int insert(Time time);//增加
    int update(Time time);//更新
@Delete("delete from time where id=#{id}")
    Integer deleteById(@Param("id") Integer id);
}

```

##### 更新与新增

创建 service 业务包，新建 TimeService 类

```java
@Service //service业务逻辑注解
public class TimeService {
    @Autowired
    TimeMapper timeMapper;
    public int save(Time time)
    {
        if (time.getId()==null)//id 为空为新增
        {
          return   timeMapper.insert(time);
        }
        else {//否则为更新
         return    timeMapper.update(time);
        }
    }
}
```

在 resource 目录下创建 mapper，新建 time.xml

```xml
<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN" "http://mybatis.org/dtd/mybatis-3-mapper.dtd" >
<mapper namespace="com.example.test.mapper.TimeMapper">
    <update id="update"> //动态更新
        update time
        <set>
            <if test="username!=null">//不为空
                username=#{username},
            </if>
            <if test="password!=null">
                password=#{password},
            </if>
        </set>
         <where>
             id=#{id}
         </where>
    </update>
</mapper>
```

##### 分页查询

> 给定参数pageNum(第几页)pageSize(多少条数据)

sql语句为

```sql
SELECT *FROM time LIMIT 0,4
---第一页
---（2-1）*4=4
---第二页
SELECT *FROM time LIMIT 4,4
---结论：(pageNum-1)*pageSize
```

mapper接口

```java
@Select("select *from time limit #{pageNum},#{pageSize}")
    List<Time> selectPage(Integer pageNum, Integer pageSize);
@Select("select count(*) from time")
    Integer selectTotal();
```

controller层

```java
//分页查询
    //分页接口路径：/time/page?pageNum= pageSize=
   // @RequestParam接受
    //limit第一个参数(pageNum-1)*pageSize,第二个参数pageSize
    @GetMapping("/page")
    public Map<String, Object> findPage(@RequestParam Integer pageNum, @RequestParam Integer pageSize)
    {
        pageNum=(pageNum-1)*pageSize;
        List<Time> data=timeMapper.selectPage(pageNum,pageSize);
     Integer total=  timeMapper.selectTotal();
     Map<String, Object> res=new HashMap<>();
     res.put("total",total);
     res.put("data",data);
        return res;
```

请求格式为：http://localhost:9090/time/page?pageNum=1&pageSize=3

