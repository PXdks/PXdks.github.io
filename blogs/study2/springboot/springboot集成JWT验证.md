---
title: springboot集成JWT验证
date: 2022-02-11
tags:
  - java
categories:
  - 后端 Back-end
---

#### springboot集成JWT验证

> **导入依赖**

```xml
<dependency>
    <groupId>com.auth0</groupId>
    <artifactId>java-jwt</artifactId>
    <version>3.4.0</version>
</dependency>
```

> **token工具类**

```java
package com.example.test.utils;

import cn.hutool.core.date.DateUtil;
import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;

import java.util.Date;

public class TokenUtils {
    public static  String genToken(String userId,String sign)
    {
        return JWT.create().withAudience(userId) //将userId保存到token里面作为载荷
                .withExpiresAt(DateUtil.offsetHour(new Date(),2)) //2小时后token过期
                .sign(Algorithm.HMAC256(sign));//以password作为token的密钥
    }
}
```

> **JWT拦截器**

```java
package com.example.test.common.interceptor;

import cn.hutool.core.util.StrUtil;
import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTDecodeException;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.example.test.entity.Admin;
import com.example.test.service.AdminService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

public class Jwtinterceptor implements HandlerInterceptor {
    @Autowired
    private AdminService adminService;
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handle) throws Exception
    {
        String token=request.getHeader("token");
        if(!(handle instanceof HandlerMethod))
        {
            return  true;
        }
        //执行认证
        if(StrUtil.isBlankIfStr(token))
        {
            throw new RuntimeException("无token,请重新登录");
        }
        //获取token中 userId
        String userId;
        try {
            userId= JWT.decode(token).getAudience().get(0);
        }catch (JWTDecodeException j)
        {
            throw new RuntimeException("token验证失败");
        }
        //根据token中的userId查询数据库
        Admin admin=adminService.getById(userId);
        if(admin==null)
        {
            throw new RuntimeException("用户不存在，请重新登录");
        }
        //用户密码加签验证 token
        JWTVerifier jwtVerifier=JWT.require(Algorithm.HMAC256(admin.getPassword())).build();
        try {
            jwtVerifier.verify(token);
        }catch (JWTVerificationException j)
        {
            throw new RuntimeException("token验证失败,请重新登录");
        }
        return true;

    }

}
```

> **拦截器配置**

```java
package com.example.test.config;
import com.example.test.common.interceptor.Jwtinterceptor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
@Configuration
public class InterceptorConfig implements WebMvcConfigurer {
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
registry.addInterceptor(jwtinterceptor())
        .addPathPatterns("/**").excludePathPatterns("/admin/log","/admin/register","/**/export","/**/import");
    }
    @Bean //Bean注入
    public Jwtinterceptor jwtinterceptor()
    {
        return new Jwtinterceptor();
    }
}
```

实体类增加字段`private String token;`

> adminController

```java
@PostMapping("/log")
 public Admin login(@RequestBody Admin admin)
{
    QueryWrapper<Admin> queryWrapper=new QueryWrapper<>();
    queryWrapper.eq("username",admin.getUsername());
    queryWrapper.eq("password",admin.getPassword());
 
    Admin one= adminService.getOne(queryWrapper);
    String token= TokenUtils.genToken(one.getId().toString(),one.getPassword());
    one.setToken(token);//设置token
    return one;
 }
```

> **前端改造**

**Login.vue**

```vue
    request.post("/admin/log",this.loginForm).then(res=>{
        console.log(res);
        if(res)
              {//存储请求的res数据
                localStorage.setItem("user",JSON.stringify(res));
               localStorage.setItem("username",this.loginForm.username);
                sessionStorage.setItem("isLogin",'true');
                this.$message.success("登录成功");
                this.$router.push("/");
              }
              else{
                this.$message.error("信息错误");
              }
      })
    }
    else
    {
      this.$message({
        message:"信息错误",
        center:true,
        type: 'error'
      });
    }
  })
},
```

**router/index.js**

```js
let user=localStorage.getItem("user")
if(user)
{
  console.log("登录成功！")
}
else if(to.path!=="/login"&&to.path!=="/register"&&to.path!=="logout"){
  ElementUI.Message({
    message:"未登录，请登录",
    type:"error",
  })
}
```