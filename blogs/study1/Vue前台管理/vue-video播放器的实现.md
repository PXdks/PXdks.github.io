---
title: vue-video的实现
date: 2022-06-16
tags:
  - vue
  - java
categories:
  - 前端 Front-end
---

### vue集成播放器

下载`vue-video`

```
npm install vue-video -s
```

```vue
<template>
<div>
  <div class="demo">
    <video-player  ref="videoPlayer"
                  class="vjs-custom-skin video-player"
                  :options="playerOptions"
                  :playsinline="true"

                 ></video-player>
  </div>
</div>
</template>

<script>
import {videoPlayer} from 'vue-video-player'//引用
import 'video.js/dist/video-js.css'
export default {
  name: "VideoDetail",
  components: {
    videoPlayer
  },
  created() {
    let id = this.$route.query.id;
    this.request.get("/file/detail/" + id).then(res => {
      this.playerOptions.sources[0].src = res.url;
      console.log(this.playerOptions.sources[0].src) //赋值
    })
  },
  data() {
    return {
      playerOptions: {
        playbackRates: [0.7, 1.0, 1.5, 2.0], //播放速度
        autoplay: false, //如果true,浏览器准备好时开始回放。
        muted: false, // 默认情况下将会消除任何音频。
        loop: false, // 导致视频一结束就重新开始。
        preload: 'auto', // 建议浏览器在<video>加载元素后是否应该开始下载视频数据。auto浏览器选择最佳行为,立即开始加载视频（如果浏览器支持）
        language: 'zh-CN',
        // aspectRatio: '4:3', // 将播放器置于流畅模式，并在计算播放器的动态大小时使用该值。值应该代表一个比例 - 用冒号分隔的两个数字（例如"16:9"或"4:3"）
        //   fluid: true, // 当true时，Video.js player将拥有流体大小。换句话说，它将按比例缩放以适应其容器。
        sources: [{
          type: "video/mp4",
          src: ''//url地址

        }],

        poster: "", //你的封面地址
        // width: document.documentElement.clientWidth,
        notSupportedMessage: '此视频暂无法播放，请稍后再试', //允许覆盖Video.js无法播放媒体源时显示的默认信息。
        controlBar: {
          timeDivider: true,
          durationDisplay: true,
          remainingTimeDisplay: false,
          fullscreenToggle: true  //全屏按钮
        }

      }
    }
  }
}


</script>

<style scoped>

</style>
```

> video

```vue
<template>
<div style="padding: 10px 0">
  <el-card>
    <div style="padding: 10px 0;border-bottom: 1px dashed darkgrey ;" v-for="item in videos" :key="item.id">
      <el-tag style="cursor: pointer;font-size: 18px" size="medium" @click="detail(item.id)">{{item.name}}</el-tag>
      <el-tag style="float: right;" hit="true" type="success" >{{item.size}}kb</el-tag>
    </div>
  </el-card>
</div>
</template>

<script>
export default {

  name: "Video",

  created() {
    this.request.get("/echarts/file").then(res=>{
     this.videos=res.filter(v=>v.type==='flv'||v.type==='mp4');
      console.log(this.videos);
    })
  },
  data()
  {
    return{
      videos:[],
    }
  },
  methods:{
    detail(id)
    {
      this.$router.push({path:"/front/videoDetail",query:{id:id}})
    }
  }
}
</script>

<style scoped>

</style>
```