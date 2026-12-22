module.exports = {
    title: "Farewell",
    description: "It takes two to tango.",
    dest: "public",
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
         themePicker: {
      colorName1: '#0033FF', // 极浓海蓝
      colorName2: '#8B00FF', // 紫罗兰色
      colorName3: '#00BFFF', // 深天蓝
      colorName4: '#FF8C00' // 暗橙
    },
        type: "blog",
        // 评论与浏览量由自建服务（server/）提供：
        // 历史评论已从 LeanCloud 备份迁移到服务端 seed，不再依赖 LeanCloud / giscus。
        // visitor 控制是否显示文章访问量；apiBase 为评论服务地址（分享链接带 sharecode）。
        commentConfig: {
            visitor: true,
            apiBase: process.env.COMMUNITY_API_BASE || "https://pxdks-blog-comments.app.workbuddy.host/?sharecode=MGQVGSAZ65",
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
};
