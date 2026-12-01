import { languageOf } from './fileType'

/** 轻量语法高亮：按语言用一组有序正则切分 token，输出带 tk-* 类名的 HTML */
type Rule = [cls: string, re: RegExp]

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const KEYWORDS =
  'and|as|async|await|break|case|catch|class|const|continue|def|default|del|do|elif|else|elsif|end|enum|except|export|extends|finally|fn|for|from|func|function|if|impl|import|in|interface|is|let|match|module|new|not|or|package|pass|private|protected|public|raise|return|self|static|struct|super|switch|this|throw|try|type|var|while|with|yield|echo|fi|then|esac|done|local|set|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|TABLE|INTO|VALUES|JOIN|ON|AND|OR|ORDER|BY|GROUP|LIMIT'

const RULES: Record<string, Rule[]> = {
  html: [
    ['comment', /<!--[\s\S]*?-->/y],
    ['tag', /<!DOCTYPE[^>]*>/iy],
    ['tag', /<\/?[A-Za-z][\w:-]*/y],
    ['tag', /\/?>/y],
    ['attr', /\s[A-Za-z_:][\w:.-]*(?==)/y],
    ['string', /"[^"]*"|'[^']*'/y],
  ],
  yaml: [
    ['comment', /#.*/y],
    ['key', /^[ \t-]*[\w.$-]+(?=\s*[:=])/my],
    ['key', /^\s*\[[^\]\n]+\]/my],
    ['string', /"(?:[^"\\\n]|\\.)*"|'[^'\n]*'/y],
    ['number', /\b\d+(?:\.\d+)?(?:[KMG]i?B)?\b/y],
    ['keyword', /\b(?:true|false|null|yes|no|on|off)\b/y],
  ],
  json: [
    ['key', /"(?:[^"\\\n]|\\.)*"(?=\s*:)/y],
    ['string', /"(?:[^"\\\n]|\\.)*"/y],
    ['number', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y],
    ['keyword', /\b(?:true|false|null)\b/y],
  ],
  markdown: [
    ['keyword', /^#{1,6} .*/my],
    ['comment', /^>.*/my],
    ['string', /`[^`\n]+`/y],
    ['attr', /^\s*(?:[-*+]|\d+\.) /my],
    ['tag', /\*\*[^*\n]+\*\*/y],
  ],
  css: [
    ['comment', /\/\*[\s\S]*?\*\//y],
    ['string', /"[^"\n]*"|'[^'\n]*'/y],
    ['attr', /[\w-]+(?=\s*:)/y],
    ['number', /-?\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms)?\b/y],
    ['tag', /[.#]?[A-Za-z][\w-]*(?=[^{}]*\{)/y],
  ],
  code: [
    ['comment', /\/\/.*|#(?!!).*|\/\*[\s\S]*?\*\/|--\s.*/y],
    ['comment', /#!.*/y],
    ['string', /`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y],
    ['keyword', new RegExp(`\\b(?:${KEYWORDS})\\b`, 'y')],
    ['number', /\b\d+(?:\.\d+)?\b/y],
    ['keyword', /\b(?:true|false|null|None|True|False|undefined|nil)\b/y],
    ['func', /\b[A-Za-z_]\w*(?=\s*\()/y],
    ['attr', /@[\w.]+/y],
  ],
  plain: [],
}

export function highlight(code: string, ext: string): string {
  const rules = RULES[languageOf(ext)] ?? []
  if (!rules.length) return esc(code)
  let out = ''
  let plain = ''
  let i = 0
  outer: while (i < code.length) {
    for (const [cls, re] of rules) {
      re.lastIndex = i
      const m = re.exec(code)
      if (m && m.index === i && m[0].length) {
        if (plain) { out += esc(plain); plain = '' }
        out += `<span class="tk-${cls}">${esc(m[0])}</span>`
        i += m[0].length
        continue outer
      }
    }
    plain += code[i++]
  }
  return out + esc(plain)
}

/** 大纲：HTML 标题或 Markdown/代码中的标题、函数、类 */
export interface OutlineEntry { level: number; text: string; line: number }

export function outline(code: string, ext: string): OutlineEntry[] {
  const lang = languageOf(ext)
  if (lang === 'html') {
    const tpl = document.createElement('template')
    tpl.innerHTML = code
    const lines = code.split('\n')
    return Array.from(tpl.content.querySelectorAll('h1,h2,h3,h4,h5,h6'), (h) => {
      const text = (h.textContent ?? '').trim()
      const line = lines.findIndex((l) => l.includes(text)) + 1
      return { level: Number(h.tagName[1]), text, line }
    })
  }
  const out: OutlineEntry[] = []
  code.split('\n').forEach((l, idx) => {
    const md = /^(#{1,6}) (.*)/.exec(l)
    if (md && lang !== 'code' && lang !== 'yaml') out.push({ level: md[1].length, text: md[2], line: idx + 1 })
    else if (lang === 'code') {
      const fn = /^(\s*)(?:export\s+)?(?:async\s+)?(def|class|function)\s+([\w$]+)/.exec(l)
      if (fn) out.push({ level: 1 + Math.floor(fn[1].length / 2), text: `${fn[2]} ${fn[3]}`, line: idx + 1 })
    } else if (lang === 'yaml') {
      const k = /^([\w.-]+)\s*[:=]/.exec(l)
      if (k) out.push({ level: 1, text: k[1], line: idx + 1 })
    }
  })
  return out
}
