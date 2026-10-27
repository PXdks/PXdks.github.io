---
title: 快速搭建一个springboot+vue的管理系统
date: 2022-02-15
sticky: 3
tags:
  - vue
  - java
categories:
  - 前端 Front-end
---
从 Spring Boot 和 Vue 项目初始化开始，逐步搭建包含登录、菜单与权限管理的前后端系统。

<!-- more -->
#### ***快速搭建一个springboot+vue的管理系统***

> **前期准备工作**

创建一个springboot项目

- 导入依赖

```xml

<!-- 启动依赖 -->
<dependency>
    <groupId>org.mybatis.spring.boot</groupId>
    <artifactId>mybatis-spring-boot-starter</artifactId>
    <version>2.2.1</version>
</dependency>
<!-- mybatis-plus代码生成器依赖启动依赖 -->
<dependency>
    <groupId>com.baomidou</groupId>
    <artifactId>mybatis-plus-generator</artifactId>
    <version>3.5.1</version>
</dependency>
<!-- hutool工具类-->
<dependency>
 <groupId>cn.hutool</groupId>
 <artifactId>hutool-all</artifactId>
 <version>5.7.20</version>
 </dependency> 
 <!-- mybatis-plus依赖 -->
 <dependency>
<groupId>com.baomidou</groupId>
 <artifactId>mybatis-plus-boot-starter</artifactId>
 <version>3.5.0</version>
 </dependency>
 <!-- mysql依赖 -->
<dependency>
<groupId>mysql</groupId>
<artifactId>mysql-connector-java</artifactId>
</dependency>
<!--web启动支持依赖 -->
<dependency>
<groupId>org.springframework.boot</groupId>
 <artifactId>spring-boot-starter-web</artifactId>
</dependency>
```

- application.properties配置

```properties
server.port=9090
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver
spring.datasource.username=root
spring.datasource.password=123456
spring.datasource.url=jdbc:mysql://localhost:3306/springboot-vue?useUnicode=true&characterEncoding=utf-8&allowMultiQueries=true&useJDBCCompliantTimezoneShift=true&serverTimezone=UTC
mybatis.mapper-locations=classpath:mapper/*.xml
```

- 数据库表的建立

  **以time表为实例**

id(自增主键)，username，password，email， create_time五个字段

- 实体类

  ```java
  @ToString
  @Data
  @TableName(value = "time")
  public class Time {
      @TableId(type = IdType.AUTO)
      private Integer id;
      private String username;
      @JsonIgnore
      private String password;
      private String email;
      @TableField(value = "create_time")
      private Timestamp createtime;
  }
  ```

- mybatis-plus分页插件 /config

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

- Mapper接口

```java
package com.example.test.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.test.entity.Time;
import org.apache.ibatis.annotations.*;

@Mapper
public interface TimeMapper  extends BaseMapper<Time> {
//    @Select("SELECT *FROM time")
//    List<Time> findAll();
//    @Insert("INSERT INTO time(username,password) VALUES(#{username},#{password})")
//    int insert(Time time);
//    int update(Time time);
//@Delete("delete from time where id=#{id}")
//    Integer deleteById(@Param("id") Integer id);
//@Select("select *from time  where username like #{username} limit #{pageNum},#{pageSize}")
//    List<Time> selectPage(Integer pageNum, Integer pageSize,String username);
//@Select("select count(*) from time where username like concat('%',#{username},'%')")
//    Integer selectTotal(String username);


}
```

- Service业务类

```java
@Service
public class TimeService extends ServiceImpl<TimeMapper,Time> {
}
```

- Controller MVC类

```java
@RestController
@RequestMapping("/time")
public class TimeController {
//    @Autowired
//    private TimeMapper timeMapper;
    @Autowired
    private TimeService timeService;
    @GetMapping
    public List<Time> findAll()
    {
//    List all= timeMapper.findAll();
//        return all;
        return timeService.list();
    }
    @PostMapping("/select")
    public Time get( @RequestParam String username)
    {
        QueryWrapper<Time> queryWrapper=new QueryWrapper<>();
        queryWrapper.eq("username",username);
        return timeService.getOne(queryWrapper);
    }
    @PostMapping
    public  boolean save(@RequestBody Time time)
    {
        //更新或新增
        return timeService.saveTime(time);
    }
    //删除
    @DeleteMapping("/{id}")
    public boolean delete(@PathVariable Integer id)
    {
      //  return timeMapper.deleteById(id);
        return timeService.removeById(id);
    }
    //批量删除
    @PostMapping("/del/batch")
    public boolean deleteBatch(@RequestBody List<Integer> ids)
    {
        return timeService.removeByIds(ids);
    }
    //分页查询
    //分页接口路径：/time/page?pageNum= pageSize=
   // @RequestParam接受
    //limit第一个参数(pageNum-1)*pageSize,第二个参数pageSize
    @GetMapping("/page")
//    public Map<String, Object> findPage(@RequestParam Integer pageNum,
//                                        @RequestParam Integer pageSize,
//                                        @RequestParam String username)
//    {
//        pageNum=(pageNum-1)*pageSize;
//        username="%"+username+"%";
//        List<Time> data=timeMapper.selectPage(pageNum,pageSize,username);
//     Integer total=  timeMapper.selectTotal(username);
//     Map<String, Object> res=new HashMap<>();
//     res.put("total",total);
//     res.put("data",data);
//        return res;
        //分页查询mybatis-plus框架
    public IPage<Time> findPage(@RequestParam Integer pageNum,
                                        @RequestParam Integer pageSize,
                                        @RequestParam(defaultValue = "") String username,
                                        @RequestParam(defaultValue = "" )String email)
    {
        IPage<Time> page=new Page<>(pageNum,pageSize);
      QueryWrapper queryWrapper=  new QueryWrapper<>();
      if(!"".equals(username))
      {
          queryWrapper.like("username",username);
      }
        if(!"".equals(username))
        {
            queryWrapper.like("email",email);
        }

      return timeService.page(page,queryWrapper);
    }
}
```

> **前端vue**

```vue
<template>
  <el-container style="height: 100%; border: 1px solid #eee">
    <el-aside :width="size+'px'" style="background-color: rgb(48, 65, 86);height: 100%;box-shadow: 2px 0 6px rgb(0 21 41/35%);">

        <el-menu :default-openeds="['1', '3']" style="height: 100%;overflow-x: hidden; "
             text-color="#fff" background-color="rgb(48, 65, 86)"
             :collapse="IsCollapse"
             :collapse-transition="false"
             router>
      <div style="height: 60px;line-height: 60px;text-align: center;color: #eeeeee">
        <b v-show="textLog">后台管理系统</b>
      </div>
        <el-menu-item index="/main">
          <template slot="title"><i class="el-icon-house"></i><span slot="title">主页</span></template>
        </el-menu-item>
      <el-submenu index="2">
        <template slot="title"><i class="el-icon-menu"></i><span slot="title">系统管理</span></template>
          <el-menu-item index="/user">用户管理</el-menu-item>
        <el-menu-item index="/role">角色管理</el-menu-item>
        <el-menu-item index="/menu">菜单管理</el-menu-item>
          <el-menu-item index="/book">图书管理</el-menu-item>
        <el-menu-item index="/file">文件管理</el-menu-item>
      </el-submenu>
      <el-menu-item index="/message">
        <template slot="title"><i class="el-icon-message-solid"></i><span slot="title">信息查询</span></template>
      </el-menu-item>
    </el-menu>
    </el-aside>
    <el-container>
      <el-header style=" border-bottom: 1px solid #ccc;">
 <div style="font-size: 12px;line-height: 60px;display: flex">
    <div style="flex: 1;font-size: 18px">
      <span :class="collapseClass" style="cursor: pointer" @click="collapse"></span>
      <el-breadcrumb separator="/" style="display: inline-block;margin-left: 10px">
      <el-breadcrumb-item :to="{ path: '/main' }">首页</el-breadcrumb-item>
      <el-breadcrumb-item>{{currentPathName}}</el-breadcrumb-item>
    </el-breadcrumb>
    </div>
    <el-dropdown style="width: 200px;text-align: right;" >
      <span style="cursor: pointer">
        <img class="logo" :src="avatar">
        <i class="el-icon-setting" style="margin-right: 15px;">   <span>{{ username }}</span></i>
      </span>

      <el-dropdown-menu slot="dropdown" >
        <el-dropdown-item style="font-size: 14px" ><i class="el-icon-user-solid"></i><span @click='$router.push("/personInfo")'>个人信息</span> </el-dropdown-item>
        <el-dropdown-item style="font-size: 14px"><el-popconfirm
            confirm-button-text='好的'
            cancel-button-text='不用了'
            icon="el-icon-info"
            icon-color="red"
            title="确定退出吗？"
            @confirm="logout"
        >
          <span slot="reference" ><i class="el-icon-s-home"></i>退出</span>
        </el-popconfirm></el-dropdown-item>
      </el-dropdown-menu>
    </el-dropdown>
  </div>

      </el-header>

      <el-main>
        <router-view @refreshAva="getAva"/>

      </el-main>
    </el-container>
  </el-container>
</template>

<script>
import Aside from "@/components/Aside";
import Header from "@/components/Header";
import request from "@/utils/request";

export default {
name: "Home",
  data() {
    return {
      IsCollapse:false,
      collapseClass:"el-icon-s-fold",
      textLog:true,
      headerBg:'headerBg',
      size:200,
    }
  },


  methods :{
 
  collapse()
  {
    this.IsCollapse=!this.IsCollapse;
    if(this.IsCollapse)//收缩
    {
      this.size=64;
      this.collapseClass="el-icon-s-unfold";
      this.textLog=false
    }
    else{//展开
      this.size=200
      this.collapseClass="el-icon-s-fold";
      this.textLog=true
    }
  },



}
</script>

<style >
.headerBg{
  background:#eeeeee!important;
}
.el-aside {
  color: #333;
}
</style>
```

User.vue

```vue
<template>
<div>
  <div style="padding: 10px 0;margin-top:auto">
    <el-input style="width: 200px" suffix-icon="el-icon-search" placeholder="请输入用户名" v-model="username"></el-input>
    <el-input style="width: 200px;margin-left: 5px" suffix-icon="el-icon-message" placeholder="请输入邮箱" v-model="email"></el-input><el-button style="margin-left: 5px" type="primary" @click="search">搜索</el-button>
    <el-button type="warning" @click="reset">重置</el-button>
  </div>
  <div style="padding: 10px 0;margin-top:auto">

    <el-button type="primary" icon="el-icon-circle-plus-outline" @click="handleAdd">新增</el-button>
    <el-popconfirm
        confirm-button-text='确定'
        cancel-button-text='取消'
        icon="el-icon-info"
        icon-color="red"
        title="确定删除吗？"
        @confirm="delBatch"
    >
      <el-button style="margin-left: 5px" type="danger" icon="el-icon-remove-outline" slot="reference" >批量删除</el-button>
    </el-popconfirm>

    <el-button style="margin-left: 5px" type="success" icon="el-icon-bottom" @click="exp">导出</el-button>
    <el-upload action="http://localhost:9090/time/import" style="display: inline-block" :on-success="handleImportSuccess" :show-file-list="false">
    <el-button style="margin-left: 5px" type="success" icon="el-icon-top" @click>导入</el-button>
      </el-upload>
  </div>
  <el-table :data="tableData" border stripe :header-cell-class-name="headerBg"
            @selection-change="handleSelectionChange">
    <el-table-column type="selection" width="55">
    </el-table-column>
    <el-table-column prop="id" label="id" width="70">
    </el-table-column>
    <el-table-column prop="username" label="姓名" width="120">
    </el-table-column>
    <el-table-column prop="password" label="密码">
    </el-table-column>
    <el-table-column prop="email" label="邮箱">
    </el-table-column>
    <el-table-column prop="createtime" label="创建时间">
    </el-table-column>
    <el-table-column label="操作">
      <template slot-scope="scope">
        <el-button type="success" icon="el-icon-edit" @click="handLeEdit(scope.row)">编辑</el-button>
        <el-popconfirm
            confirm-button-text='确定'
            cancel-button-text='取消'
            icon="el-icon-info"
            icon-color="red"
            title="确定删除吗？"
            @confirm="handleDel(scope.row.id)"
        >
          <el-button type="danger" icon="el-icon-remove-outline" slot="reference" style="margin-left: 5px">删除</el-button>
        </el-popconfirm>

      </template>
    </el-table-column>
  </el-table>
  <div style="padding: 10px 0">
    <el-pagination
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
        :current-page="pageNum"
        :page-sizes="[5, 10,15, 20]"
        :page-size="pageSize"
        layout="total, sizes, prev, pager, next, jumper"
        :total="total">
    </el-pagination>
  </div>
  <el-dialog title="用户信息" :visible.sync="dialogFormVisible" width="35%">
    <el-form :model="form" label-width="120px" size="small">
      <el-form-item label="用户名" >
        <el-input v-model="form.username" autocomplete="off" ></el-input>
      </el-form-item>
      <el-form-item label="邮箱" >
        <el-input v-model="form.email" autocomplete="off"></el-input>
      </el-form-item>

    </el-form>
    <div slot="footer" class="dialog-footer">
      <el-button @click="dialogFormVisible = false">取 消</el-button>
      <el-button type="primary" @click="save">确 定</el-button>
    </div>
  </el-dialog>
</div>
</template>

<script>
import request from "@/utils/request";

export default {
  name: "User",
  data()
  {
    return{
      tableData:[],
      email:"",
      total:0,
      size:200,
      pageNum:1,
      pageSize:5,
      username:"",
      form:{},
      dialogFormVisible:false,
      multipleSelection:[],
      headerBg:'headerBg',
    }
  },
  created() {
    this.load();
  },
  methods:{

    search()
    {this.load();},
    handleAdd(){
      this.dialogFormVisible=true;
      this.form={};
    },
    handleDel(id)
    {
      request.delete("/time/"+id).then(res=>{
        if(res)
        {
          this.$message.success("删除成功");

        }
        else {
          this.$message.error("删除失败")
        }
        this.load();

      })
    },
    handLeEdit(row)
    {
      this.form=row;
      this.dialogFormVisible=true;

    },
    reset()
    {
      this.username="";
      this.email="";
      this.load();
    },
    save()
    {
      request.post("/time",this.form).then(res=>{
        if(res)
        {
          this.$message.success("保存成功");

        }
        else {
          this.$message.error("保存失败")
        }
        this.load();
        this.dialogFormVisible=false;
      })
    },
    load() {
      request.get("/time/page",{
        params:{
          pageNum: this.pageNum,
          pageSize: this.pageSize,
          username: this.username,
          email: this.email
        }
      } ).then(res=>{
        console.log(res);
        this.tableData=res.records;
        this.total=res.total;
      })
      //   fetch("http://localhost:9090/time/page?pageNum="+this.pageNum+"&pageSize="+this.pageSize+"&username="+this.username).then(res=>res.json()).then(res=>{
      //   console.log(res);
      //   this.tableData=res.records;
      //   this.total=res.total;
      // })},
    },
    handleSelectionChange(val)
    {
      console.log(val);
      this.multipleSelection=val;
    },
    delBatch()
    {
      let ids=this.multipleSelection.map(value => value.id)//[{},{},{}]=>[, , ,]
      request.post("/time/del/batch",ids).then(res=>{
        if(res)
        {
          this.$message.success("批量删除成功");

        }
        else {
          this.$message.error("批量删除失败");
        }
        this.load();

      })
    },
    handleSizeChange(pageSize)
    {
      console.log(pageSize)
      this.pageSize=pageSize;
      this.load();
    },
    handleCurrentChange(pageNum)
    {
      console.log(pageNum)
      this.pageNum=pageNum;
      this.load();
    },
   
 
}
</script>

<style >
.headerBg{
  background:#eeeeee!important;
}
</style>
```

request.js

```js
//request.js用来请求数据，封装的代码如下：

import axios from 'axios'
import ElementUI from "element-ui";

const request = axios.create({
    baseURL: 'http://localhost:9090',  // 注意！！ 这里是全局统一加上了 '/api' 前缀，也就是说所有接口都会加上'/api'前缀在，页面里面写接口的时候就不要加 '/api'了，否则会出现2个'/api'，类似 '/api/api/user'这样的报错，切记！！！
    timeout: 5000
})

// request 拦截器
// 可以自请求发送前对请求做一些处理
// 比如统一加token，对请求参数统一加密
request.interceptors.request.use(config => {
    config.headers['Content-Type'] = 'application/json;charset=utf-8';
    let user=localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")):null;
    if(user)
    {
        config.headers['token'] = user.token;  // 设置请求头
    }

    return config
}, error => {
    return Promise.reject(error)
});

// response 拦截器
// 可以在接口响应后统一处理结果
request.interceptors.response.use(
    response => {
        let res = response.data;
        // 如果是返回的文件
        if (response.config.responseType === 'blob') {
            return res
        }
        // 兼容服务端返回的字符串数据
        if (typeof res === 'string') {
            res = res ? JSON.parse(res) : res
        }
        return res;
    },
    error => {
        console.log('err' + error) // for debug
        return Promise.reject(error)
    }
)


export default request
```
