// 评论区单楼分享卡片（Canvas 绘制，导出 PNG）
// 纯文本绘制，不解析 HTML，无 XSS 风险；仅依赖浏览器原生 Canvas API。

const CARD_W = 640
const SCALE = 2
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif'

const PALETTES = {
  light: {
    bg1: '#fbfdfb',
    bg2: '#eef7f2',
    ink: '#1c2b25',
    sub: '#688077',
    accent: '#2f9c72',
    accent2: '#69cfa6',
    bubble: '#ffffff',
    bubbleBorder: '#dbeae3',
    codeBg: '#eef5f1',
    line: '#dcebe4',
    watermark: '#9ab3a8'
  },
  dark: {
    bg1: '#15221c',
    bg2: '#0e1914',
    ink: '#e8f3ed',
    sub: '#94b0a3',
    accent: '#5fd3a3',
    accent2: '#2f9c72',
    bubble: '#1d2e26',
    bubbleBorder: '#2f4a3d',
    codeBg: '#23382e',
    line: '#2b4338',
    watermark: '#648476'
  }
}

function roundRect (ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function hashColor (str, dark) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0
  const hue = h % 360
  return dark ? `hsl(${hue}, 42%, 34%)` : `hsl(${hue}, 58%, 84%)`
}

function plainText (text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' [代码块] ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, ' [图片$1] ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~=]{1,3}/g, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*]\s+/gm, '· ')
    .replace(/\[sad\]|\[tear\]/gi, m => m.toLowerCase() === '[sad]' ? '😔' : '😢')
    .replace(/\s+/g, ' ')
    .trim()
}

function wrapText (ctx, text, maxWidth, maxLines) {
  const lines = []
  let line = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const next = line + ch
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = ch
      if (lines.length >= maxLines) break
    } else {
      line = next
    }
  }
  if (lines.length < maxLines && line) lines.push(line)
  if (lines.length === maxLines && line && text.length > lines.join('').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, '…')
  }
  return lines
}

// 生成单楼分享卡片 dataURL
export function renderShareCard (opts) {
  const {
    nick = '访客',
    content = '',
    floor = '1',
    time = '',
    location = '',
    device = '',
    url = '',
    avatarChar = '访',
    isAuthor = false,
    theme = 'light'
  } = opts || {}
  const p = PALETTES[theme] || PALETTES.light
  const body = plainText(content)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const pad = 36
  const bodyX = pad + 20
  const bodyW = CARD_W - pad * 2 - 40
  ctx.font = `400 18px ${FONT}`
  const lines = wrapText(ctx, body || '（这条评论没有文字内容）', bodyW, 9)
  const lineH = 30
  const H = 254 + lines.length * lineH + 74

  canvas.width = CARD_W * SCALE
  canvas.height = H * SCALE
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'middle'

  // 背景与柔和渐变
  const bg = ctx.createLinearGradient(0, 0, CARD_W, H)
  bg.addColorStop(0, p.bg1)
  bg.addColorStop(1, p.bg2)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, H)

  // 顶部装饰色带与光晕
  const glow = ctx.createLinearGradient(0, 0, CARD_W, 0)
  glow.addColorStop(0, p.accent2)
  glow.addColorStop(1, p.accent)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, CARD_W, 6)
  ctx.globalAlpha = theme === 'dark' ? 0.09 : 0.07
  ctx.fillStyle = p.accent
  ctx.beginPath()
  ctx.arc(CARD_W - 38, 42, 96, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(CARD_W - 120, 8, 48, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  // 顶部品牌栏
  ctx.font = `700 15px ${FONT}`
  ctx.fillStyle = p.accent
  ctx.fillText('评论卡片', pad, 40)
  ctx.font = `500 13px ${FONT}`
  ctx.fillStyle = p.sub
  ctx.fillText('pxdks 的博客', pad + 74, 40)

  roundRect(ctx, CARD_W - pad - 78, 25, 78, 30, 15)
  ctx.fillStyle = p.codeBg
  ctx.fill()
  ctx.font = `600 13px ${FONT}`
  ctx.fillStyle = p.accent
  ctx.textAlign = 'center'
  ctx.fillText('#' + floor + ' 楼', CARD_W - pad - 39, 40)
  ctx.textAlign = 'left'

  // 作者信息卡
  const cardY = 74
  roundRect(ctx, pad, cardY, CARD_W - pad * 2, 96, 16)
  ctx.fillStyle = p.bubble
  ctx.fill()
  ctx.strokeStyle = p.bubbleBorder
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(pad + 38, cardY + 48, 24, 0, Math.PI * 2)
  ctx.fillStyle = hashColor(String(nick), theme === 'dark')
  ctx.fill()
  ctx.font = `700 20px ${FONT}`
  ctx.fillStyle = p.ink
  ctx.textAlign = 'center'
  ctx.fillText(String(avatarChar || '访').slice(0, 1), pad + 38, cardY + 48)
  ctx.textAlign = 'left'

  ctx.font = `700 18px ${FONT}`
  ctx.fillStyle = p.ink
  const name = String(nick || '访客').slice(0, 20)
  ctx.fillText(name, pad + 74, cardY + 36)
  const nameW = ctx.measureText(name).width
  if (isAuthor) {
    roundRect(ctx, pad + 82 + nameW, cardY + 25, 42, 22, 11)
    ctx.fillStyle = p.accent
    ctx.fill()
    ctx.font = `600 12px ${FONT}`
    ctx.fillStyle = theme === 'dark' ? '#0e1914' : '#ffffff'
    ctx.textAlign = 'center'
    ctx.fillText('作者', pad + 103 + nameW, cardY + 36)
    ctx.textAlign = 'left'
  }

  ctx.font = `400 12px ${FONT}`
  ctx.fillStyle = p.sub
  const meta = [time, location, device].filter(Boolean).join('  ·  ')
  ctx.fillText(String(meta || '发布于评论区').slice(0, 68), pad + 74, cardY + 68)

  // 正文区域
  const bodyY = cardY + 122
  ctx.font = `400 18px ${FONT}`
  ctx.fillStyle = p.ink
  lines.forEach((line, i) => {
    ctx.fillText(line, bodyX, bodyY + i * lineH + 12)
  })

  // 底部链接与落款
  const footY = H - 66
  ctx.strokeStyle = p.line
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, footY)
  ctx.lineTo(CARD_W - pad, footY)
  ctx.stroke()

  ctx.font = `500 13px ${FONT}`
  ctx.fillStyle = p.accent
  const shortUrl = String(url || 'pxdks.github.io').replace(/^https?:\/\//, '')
  ctx.fillText(shortUrl.length > 60 ? shortUrl.slice(0, 57) + '…' : shortUrl, pad, footY + 25)
  ctx.font = `400 12px ${FONT}`
  ctx.fillStyle = p.watermark
  ctx.textAlign = 'right'
  ctx.fillText('来自评论区', CARD_W - pad, footY + 25)
  ctx.textAlign = 'left'

  try {
    return canvas.toDataURL('image/png')
  } catch (e) {
    return null
  }
}
