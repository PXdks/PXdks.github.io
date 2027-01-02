module.exports = {
    title: "Farewell",
    description: "It takes two to tango.",
    dest: "public",
    // 只把博客正文与 Vue 组件当页面扫描：server/ 里的旧后端源码和依赖自带 README
    // 曾被 VuePress 当成页面（产物出现 /server/node_modules/...，改 config 热重载时还会
    // 让 @vuepress/plugin-blog 崩溃），这里统一排除。
    patterns: [
        "**/*.md",
        "**/*.vue",
        "!server/**",
        "!scripts/**",
        "!public/**",
    ],
    locales: {
        "/": {
            lang: "zh-CN", // 仅供参考，具体 lang 配置根据自己需求定义
        },
    },
    head: [
        [
            "link",
            {
                rel: "icon",
                href: "/favicon.png",
            },
        ],
        [
            "meta",
            {
                name: "viewport",
                content: "width=device-width,initial-scale=1,user-scalable=no",
            },
        ],
    ],

    theme: "reco",
    themeConfig: {
        // 404 使用自建的 SwiftUI 风格页面（.vuepress/theme/layouts/404.vue），
        // 不再加载腾讯公益 404 脚本（其拼图/二维码样式与站点风格不统一）
        noFoundPageByTencent: false,
         themePicker: {
      colorName1: '#0033FF', // 极浓海蓝
      colorName2: '#8B00FF', // 紫罗兰色
      colorName3: '#00BFFF', // 深天蓝
      colorName4: '#FF8C00' // 暗橙
    },
        type: "blog",
        // 评论：自建评论服务（server/community.js，部署在 WorkBuddy 云服务），
        // 服务端按访客请求记录每条评论的提交时间、IP 大致归属地与浏览器/设备；
        // 前端支持表情插入与回复。服务不可用时评论区组件自动降级到 giscus（GitHub Discussions）。
        // 浏览量：Vercount 公共计数器（免费、免注册），失败时回退 /views.json 基线。
        commentConfig: {
            apiBase: "https://pxdks-blog-comments.app.workbuddy.host/?sharecode=MGQVGSAZ65",
            // 本地开发时优先连本机新启的 server/community.js（未部署的新接口也能本地完整验证）
            localApiBase: "http://127.0.0.1:3001",
            visitor: true,
        },
        // 默认值是 true 。设置为 false 来禁用所有页面的 下一篇 链接
        nextLinks: true,
        // 默认值是 true 。设置为 false 来禁用所有页面的 上一篇 链接
        prevLinks: true,
        smoothScroll: true,
        nav: [{
                text: "首页",
                link: "/",
                icon: "reco-home",
            },
            {
                text: "动态",
                link: "/timeline/",
                icon: "reco-date",
            },
            {
                text: "文档",
                icon: "reco-message",
                items: [{
                        text: "Vue.js官方文档",
                        link: "https://cn.vuejs.org/",
                    },
                    {
                        text: "vuepress-reco官方文档",
                        link: "https://vuepress-theme-reco.recoluan.com/",
                    },
                    {
                        text: "Element官方文档",
                        link: "https://element.eleme.cn/#/zh-CN",
                    },
                    {
                        text: "Mybatis-Plus官方文档",
                        link: "https://baomidou.com/",
                    },
                    {
                        text: "功能网站",
                        link: "https://xiangjianan.gitee.io/lks/",
                    },
                ],
            },
            {
                text: "Contact",
                icon: "reco-message",
                items: [{
                    text: "GitHub",
                    link: "https://github.com/PXdks",
                    icon: "reco-github",
                }, ],
            },
            {
                text: "实用工具",
                icon: "reco-menu",
                items: [{
                        text: "中国色",
                        link: "http://zhongguose.com/",
                    },
                    {
                        text: "免费api",
                        link: "https://api.sumt.cn/",
                    },
                ],
            },
        ],
        sidebar: {
            "/docs/theme-reco/": ["", "theme", "plugin", "api"],
        },
        type: "blog",
        huawei: false,
        blogConfig: {
            category: {
                location: 2,
                text: "文章分类",
            },
            tag: {
                location: 3,
                text: "Tag",
            },
        },

        friendLink: [{
                title: "午后南杂",
                desc: "Enjoy when you can, and endure when you must.",
                email: "1156743527@qq.com",
                link: "https://www.recoluan.com",
            },
            {
                title: "vuepress-theme-reco",
                desc: "A simple and beautiful vuepress Blog & Doc theme.",
                avatar: "https://vuepress-theme-reco.recoluan.com/icon_vuepress_reco.png",
                link: "https://vuepress-theme-reco.recoluan.com",
            },
            {
                title: "Yida",
                desc: "It takes two to tango.",
                link: "https://zyj_yida.gitee.io/",
            },
        ],
        logo: "/logo-mark.svg",
        search: true,
        searchMaxSuggestions: 10,
        lastUpdated: "Last Updated",
        subSidebar: "auto", //在所有页面中启用自动生成子侧边栏，原 sidebar 仍然兼容,
        sidebarDepth: 1,
        displayAllHeaders: false,
        author: "Farewell",
        authorAvatar: "/avatar.jpg",
        record: "无",
        startYear: "2022",
    },

    markdown: {
        lineNumbers: true,
    },

    plugins: [
        [
            "vuepress-plugin-auto-sidebar",
            {
                collapse: {
                    open: true,
                },
            },
        ],
        ["flowchart"],
        [
            "@vuepress/last-updated",
            {
                transformer: (timestamp, lang) => {
                    return new Date(timestamp).toUTCString();
                    //或者用下面这段
                    // const moment = require('moment')
                    // moment.locale(lang)
                    // return moment(timestamp).toLocaleString()
                },
            },
        ],
        [
            "meting",
            {
                meting: {
                    server: "netease", // netease:网易云，tencent:qq音乐，xiami:虾米音乐
                    type: "playlist",
                    mid: "5415134159",
                },
                aplayer: {
                    fixed: true,
                    mini: true,
                    // 自动播放
                    autoplay: true,
                    // 歌曲栏折叠
                    listFolded: true,
                    // 颜色
                    theme: "#229453",
                    // 播放顺序为随机
                    order: "random",
                    // 初始音量
                    volume: 0.25,
                    // 关闭歌词显示
                    lrcType: 0,
                    // 自定义歌单，追加到网易云歌单之后。改 .vuepress/music.js 即可加歌
                    additionalAudios: require("./music"),
                },
                mobile: {
                    cover: false,
                    lrc: false,
                },
            },
        ],
        [
            "sakura",
            {
                num: 20, // 默认数量
                show: true, //  是否显示
                zIndex: -1, // 层级
                img: {
                    replace: false, // false 默认图 true 换图 需要填写httpUrl地址
                    httpUrl: "...", // 绝对路径
                },
            },
        ],
        [
            "permalink-pinyin",
            {
                lowercase: true, // Converted into lowercase, default: true
                separator: "-", // Separator of the slug, default: '-'
            },
        ],
        // 看板娘已改为客户端组件（.vuepress/theme/components/Live2DWidget.vue，
        // 仅在浏览器端动态加载运行时）。原 vuepress-plugin-helper-live2d 会把
        // live2d SDK 静态注入 enhanceApp，构建期在 Node 里求值必定抛出
        // "window is not defined"，导致 build / deploy 失败，故移除。
    ],

    // 本地 dev 服务器：让 .vuepress/public 下的静态资源带 CORS 头。
    // giscus iframe 以 crossorigin=anonymous 加载自定义主题 CSS（/giscus-theme-*.css），
    // 而 VuePress 默认把 public 静态目录挂在 headers 中间件之前，响应里没有
    // Access-Control-Allow-Origin，主题会加载失败；这里覆盖 before 钩子补上 CORS 头。
    // （线上 GitHub Pages 本身会返回 Access-Control-Allow-Origin: *，无需处理）
    devServer: {
        before(app) {
            const path = require("path");
            app.use((req, res, next) => {
                res.setHeader("Access-Control-Allow-Origin", "*");
                next();
            });
            app.use(require("express").static(path.resolve(__dirname, "public")));
        },
    },
};
