// ============================================================
// 自定义歌单 —— 这里的歌会追加到播放器列表末尾，所有访客都能听到
// ============================================================
//
// 怎么加歌：
//
//   1. 把音频文件（mp3 / flac / m4a / ogg）放进  .vuepress/public/music/
//   2. 在下面的 customAudios 数组里加一项，url 写 "/music/文件名"
//
// 字段说明：
//
//   name    必填  歌名
//   artist  必填  歌手
//   url     必填  音频地址。本地文件写 "/music/xxx.mp3"，
//                 也可以填外链（必须是直链，且允许跨域访问）
//   cover   选填  封面图地址。不填会用播放器默认封面
//   lrc     选填  歌词。lrcType 当前是 0（关闭歌词），填了也不显示；
//                 想显示歌词需把 config.js 里的 lrcType 改成 3
//
// 注意事项：
//
//   - 外链音频很多有防盗链或跨域限制，浏览器会拒绝播放。
//     放本地最稳，但注意单文件别超过 100MB（GitHub 限制），
//     整个仓库建议控制在 1GB 以内。
//   - 改完这个文件后需要重新构建部署才生效：
//     ./deploy.sh
//
// ============================================================

const customAudios = [
    // ---- 来自本机 D:/CloudMusic，全部已转成浏览器可直接播放的 MP3 ----

    {
        name: "明年今日",
        artist: "陈奕迅",
        url: "/music/mingnian-jinri.mp3",
        cover: "/music/mingnian-jinri.jpg",
    },
    {
        name: "富士山下",
        artist: "陈奕迅",
        url: "/music/fuji-shangxia.mp3",
        cover: "/music/fuji-shangxia.jpg",
    },
    {
        name: "爱情转移",
        artist: "陈奕迅",
        url: "/music/aiqing-zhuanyi.mp3",
        cover: "/music/aiqing-zhuanyi.svg",
    },
    {
        name: "可惜没如果",
        artist: "林俊杰",
        url: "/music/kexi-mei-ruguo.mp3",
        cover: "/music/kexi-mei-ruguo.svg",
    },
    {
        name: "枫",
        artist: "周杰伦",
        url: "/music/feng.mp3",
        cover: "/music/feng.jpg",
    },
    {
        name: "如愿",
        artist: "王菲",
        url: "/music/ruyuan.mp3",
        cover: "/music/ruyuan.jpg",
    },
    {
        name: "体面",
        artist: "于文文",
        url: "/music/timian.mp3",
        cover: "/music/timian.jpg",
    },
    {
        name: "云烟成雨",
        artist: "房东的猫",
        url: "/music/yunyan-chengyu.mp3",
        cover: "/music/yunyan-chengyu.svg",
    },
    {
        name: "ここにいるよ",
        artist: "SoulJa / 青山テルマ",
        url: "/music/kokoni-iru-yo.mp3",
        cover: "/music/kokoni-iru-yo.svg",
    },
    {
        name: "爱到万年（箫声版）",
        artist: "未知歌手",
        url: "/music/ai-dao-wannian.mp3",
        cover: "/music/ai-dao-wannian.svg",
    },
]

module.exports = customAudios
