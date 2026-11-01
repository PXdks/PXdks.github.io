// 给正文里的每个代码块补一个「复制」按钮。
// VuePress 的代码块结构是 div[class*="language-"] > pre > code，
// 行号在独立的 .line-numbers-wrapper 里，因此取 code.innerText 即可拿到纯代码。

const ATTR = 'data-code-copy-ready'

function copyText (text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text)
  }
  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    ok ? resolve() : reject(new Error('copy failed'))
  })
}

function decorate () {
  const blocks = document.querySelectorAll('.theme-reco-content div[class*="language-"]')
  blocks.forEach((block) => {
    if (block.getAttribute(ATTR)) return
    const code = block.querySelector('pre code') || block.querySelector('code')
    if (!code) return

    block.setAttribute(ATTR, '1')

    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'code-copy'
    button.setAttribute('aria-label', '复制这段代码')
    button.innerHTML = '<span>复制</span>'

    let timer = null
    button.addEventListener('click', () => {
      copyText(code.innerText.replace(/\n$/, '')).then(() => {
        button.classList.add('is-done')
        button.innerHTML = '<span>已复制</span>'
        clearTimeout(timer)
        timer = setTimeout(() => {
          button.classList.remove('is-done')
          button.innerHTML = '<span>复制</span>'
        }, 1600)
      }).catch(() => {
        button.innerHTML = '<span>复制失败</span>'
        clearTimeout(timer)
        timer = setTimeout(() => { button.innerHTML = '<span>复制</span>' }, 1600)
      })
    })

    block.appendChild(button)
  })
}

function schedule () {
  // 正文是异步渲染的，先后尝试几次，避免首屏解析过早就绪
  ;[120, 400, 900].forEach((delay) => setTimeout(decorate, delay))
}

export function setupCodeCopy (router) {
  if (typeof window === 'undefined') return

  if (router && typeof router.afterEach === 'function') {
    router.afterEach(() => schedule())
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', schedule)
  } else {
    schedule()
  }
}
