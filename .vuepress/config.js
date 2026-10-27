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
                href: "https://framerusercontent.com/images/wW8uvLQOOIgH0t3o3EvBKUnuM.png",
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
        valineConfig: {
            appId: "J85Qc7UYzCqbzCUcAAAcdmpg-gzGzoHsz", // your appId
            appKey: "zKdwF5qkJXyNzkQhlus4v93y", // your appKey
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
        logo: "https://framerusercontent.com/images/wW8uvLQOOIgH0t3o3EvBKUnuM.png",
        search: true,
        searchMaxSuggestions: 10,
        lastUpdated: "Last Updated",
        subSidebar: "auto", //在所有页面中启用自动生成子侧边栏，原 sidebar 仍然兼容,
        sidebarDepth: 1,
        displayAllHeaders: false,
        author: "Farewell",
        authorAvatar: "https://framerusercontent.com/images/ml1TiC4XPPT2Y2TdkDF5s94IXo.png",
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
        [
            "vuepress-plugin-helper-live2d",
            {
                // 是否开启控制台日志打印(default: false)
                log: false,
                live2d: {
                    // 是否启用(关闭请设置为false)(default: true)
                    enable: true,
                    // 模型名称(default: hibiki)>>>取值请参考：
                    // https://github.com/JoeyBling/hexo-theme-yilia-plus/wiki/live2d%E6%A8%A1%E5%9E%8B%E5%8C%85%E5%B1%95%E7%A4%BA
                    model: "koharu",
                    display: {
                        position: "right", // 显示位置：left/right(default: 'right')
                        width: 135, // 模型的长度(default: 135)
                        height: 300, // 模型的高度(default: 300)
                        hOffset: 65, //  水平偏移(default: 65)
                        vOffset: 0, //  垂直偏移(default: 0)
                    },
                    mobile: {
                        show: false, // 是否在移动设备上显示(default: false)
                    },
                    react: {
                        opacity: 0.8, // 模型透明度(default: 0.8)
                    },
                },
            },
        ],
    ],
};