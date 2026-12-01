import { reactive } from 'vue'
import {
  ApiError,
  type FileApi,
  type FileItem,
  type PreviewSettings,
  type ShareItem,
  type TrashItem,
} from './types'

/* ------------------------------------------------------------------ *
 * 本地响应式 Mock：在内存中模拟文件树、分享、回收站与设置，
 * 行为与后端 api.py 保持一致（同名冲突、名称校验、30 天回收站等）。
 * ------------------------------------------------------------------ */

interface Node {
  path: string
  directory: boolean
  size: number
  mtime: number
  content?: string
}

const ts = (s: string) => Math.floor(new Date(s.replace(' ', 'T') + ':00').getTime() / 1000)
const now = () => Math.floor(Date.now() / 1000)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const latency = () => sleep(120 + Math.random() * 180)
const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('')
const baseName = (p: string) => p.split('/').pop() ?? p
const parentOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')
const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name)
const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '')

const INDEX_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>私人文件库</title>
</head>
<body>
  <h1>私人文件库</h1>
  <p>一个安全、私密的个人文件管理工具。</p>
</body>
</html>
`
const CONFIG_YAML = `# 私人文件库 · 服务配置
server:
  host: 127.0.0.1
  port: 18081
  workers: 2
storage:
  root: /work/files
  trash_retention_days: 30
upload:
  max_files: 50
  max_file_size: 512MiB
preview:
  max_mb: 5
  highlight: true
  line_numbers: true
`
const README_MD = `# 项目文档

## 目录说明
- design/ 设计稿
- reports/ 月度报告

## 备注
所有文件仅供个人使用。
`

const settings = reactive<PreviewSettings>({
  extensions: ['yaml', 'yml', 'json', 'xml', 'csv', 'txt', 'log', 'md', 'ini', 'conf', 'toml', 'py', 'js', 'ts', 'sh', 'sql', 'css'],
  max_mb: 5,
  theme: 'dark',
  mode: 'auto',
  font_size: 14,
  highlight: true,
  line_numbers: true,
})
const SUPPORTED = [
  'yaml', 'yml', 'json', 'xml', 'csv', 'tsv', 'txt', 'log', 'md', 'markdown', 'ini', 'conf', 'toml', 'py', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
  'sh', 'bash', 'zsh', 'sql', 'env', 'properties', 'go', 'java', 'c', 'h', 'cpp', 'hpp', 'rs', 'rb', 'php', 'css', 'scss', 'less', 'dockerfile', 'makefile',
]
const EDIT_EXTS = new Set('yaml,yml,json,xml,csv,tsv,txt,log,md,ini,conf,toml,py,js,sh,sql,html,htm,css'.split(','))

function seed(): Map<string, Node> {
  const m = new Map<string, Node>()
  const add = (path: string, directory: boolean, size: number, time: string, content?: string) =>
    m.set(path, { path, directory, size: content !== undefined ? new TextEncoder().encode(content).length : size, mtime: ts(time), content })
  add('Documents', true, 0, '2025-01-26 14:20')
  add('config.yaml', false, 0, '2025-01-26 13:47', CONFIG_YAML)
  add('index.html', false, 0, '2025-01-26 11:03', INDEX_HTML)
  // 与设计稿展示的大小保持一致
  m.get('config.yaml')!.size = 1229
  m.get('index.html')!.size = 4813
  // Documents 下 12 项
  add('Documents/design', true, 0, '2025-01-22 10:12')
  add('Documents/reports', true, 0, '2025-01-24 18:30')
  add('Documents/README.md', false, 0, '2025-01-20 09:05', README_MD)
  add('Documents/notes.txt', false, 0, '2025-01-25 21:44', '待办：\n1. 整理发票\n2. 备份照片\n')
  add('Documents/budget.csv', false, 0, '2025-01-18 15:02', '月份,收入,支出\n1月,12000,8200\n2月,12500,7600\n')
  add('Documents/deploy.sh', false, 0, '2025-01-15 11:20', '#!/usr/bin/env bash\nset -euo pipefail\necho "deploying..."\n')
  add('Documents/photo.jpg', false, 2_457_600, '2025-01-12 16:40')
  add('Documents/合同扫描件.pdf', false, 1_835_008, '2025-01-10 10:00')
  add('Documents/meeting.mp3', false, 5_242_880, '2025-01-08 14:10')
  add('Documents/settings.json', false, 0, '2025-01-06 08:30', '{\n  "theme": "dark",\n  "fontSize": 14,\n  "autosave": true\n}\n')
  add('Documents/backup.zip', false, 73_400_320, '2025-01-05 22:15')
  add('Documents/app.py', false, 0, '2025-01-03 19:48', 'from flask import Flask\n\napp = Flask(__name__)\n\n\n@app.get("/")\ndef index():\n    return "hello"\n')
  add('Documents/design/logo.svg', false, 3_276, '2025-01-22 10:12')
  add('Documents/reports/2024-12.md', false, 0, '2025-01-02 09:00', '# 2024 年 12 月报告\n\n## 概览\n本月完成迁移。\n')
  return m
}

const fs = reactive(seed())
const day = 86400
function tomorrowAt(h: number, min: number) {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(h, min, 0, 0)
  return Math.floor(d.getTime() / 1000)
}
const shares = reactive<(ShareItem & { token: string })[]>([
  mkShare('index.html', tomorrowAt(23, 59), ts('2025-01-26 14:01')),
  mkShare('config.yaml', now() + 7 * day - 60, ts('2025-01-26 09:18')),
  mkShare('Documents', -1, ts('2025-01-25 10:22')),
])
interface TrashEntry extends TrashItem { nodes: Node[] }
const trash = reactive<TrashEntry[]>([
  mkTrash('Old_Project', true, 13_421_773, ts('2025-01-26 12:01')),
  mkTrash('archive.zip', false, 25_690_112, ts('2025-01-25 16:40')),
  mkTrash('演示视频.mp4', false, 134_217_728, ts('2025-01-24 09:17')),
])
const storage = reactive({ used: 2.4 * 1024 ** 3, total: 10 * 1024 ** 3 })

function mkShare(path: string, expires: number, created: number) {
  const token = hex(16)
  const origin = 'https://sirenwenjianku.com'
  const isDir = fs.get(path)?.directory ?? false
  return {
    id: hex(32), token, path, name: baseName(path), directory: isDir, expires, created,
    url: `${origin}/s/${token.slice(0, 10)}`,
    download_url: isDir ? null : `${origin}/s/${token.slice(0, 10)}?download=1`,
  }
}
function mkTrash(path: string, directory: boolean, size: number, deleted: number): TrashEntry {
  return {
    id: hex(20), path, name: baseName(path), directory, size, deleted, expires: deleted + 30 * day,
    nodes: [{ path, directory, size, mtime: deleted }],
  }
}

function validName(name: string) {
  const reserved = ['_settings', '_create', '_edit', '_preview', '_login', '_logout', '_manage', '_shares', '_trash', '_api', '_ui']
  if (
    !name || name.startsWith('.') || reserved.includes(name) || /[/\\]/.test(name) ||
    /[\x00-\x1f\x7f]/.test(name) || new TextEncoder().encode(name).length > 255 || name.trim() !== name
  ) throw new ApiError(400, '无效文件名称')
  return name
}
function need(path: string) {
  const n = fs.get(path)
  if (!n) throw new ApiError(404, '文件不存在')
  return n
}
function needDir(path: string) {
  if (path === '') return
  if (!need(path).directory) throw new ApiError(400, '目标目录无效')
}
const children = (dir: string) => [...fs.values()].filter((n) => parentOf(n.path) === dir)
const subtree = (path: string) => [...fs.values()].filter((n) => n.path === path || n.path.startsWith(path + '/'))

function info(n: Node): FileItem {
  const name = baseName(n.path)
  const ext = extOf(name)
  const textual = !n.directory && (settings.extensions.includes(ext) || ext === 'html' || ext === 'htm')
  const media = /^(png|jpe?g|gif|webp|svg|pdf|mp4|webm|mp3|wav|ogg)$/.test(ext)
  return {
    name, path: n.path, directory: n.directory, ext, size: n.directory ? null : n.size, mtime: n.mtime,
    previewable: textual || media, textual,
    editable: !n.directory && EDIT_EXTS.has(ext) && n.content !== undefined && n.size <= 1024 * 1024,
    ...(n.directory ? { count: children(n.path).length } : {}),
  }
}
function relocate(from: string, to: string) {
  for (const n of subtree(from)) {
    fs.delete(n.path)
    n.path = to + n.path.slice(from.length)
    fs.set(n.path, n)
  }
}
function dropShares(path: string) {
  for (let i = shares.length - 1; i >= 0; i--) {
    const p = shares[i].path
    if (p === path || p.startsWith(path + '/')) shares.splice(i, 1)
  }
}
async function version(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

let authed = false
let user: string | null = null

export const mockApi: FileApi = {
  mock: true,

  async session() {
    await latency()
    return { authenticated: authed, user, csrf: 'mock', edit_enabled: true }
  },
  async login(username, password) {
    await sleep(500)
    if (!username.trim() || !password) throw new ApiError(401, '用户名或密码错误')
    authed = true
    user = username.trim()
    return { authenticated: true, user, csrf: 'mock', edit_enabled: true }
  },
  async logout() {
    await latency()
    authed = false
    user = null
  },

  async list(path) {
    await latency()
    needDir(path)
    const items = children(path).map(info).sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name, 'zh-CN'))
    const parts = path ? path.split('/') : []
    return {
      path,
      crumbs: parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') })),
      items,
      storage: { ...storage },
      writable: true,
    }
  },
  async mkdir(directory, name) {
    await latency()
    needDir(directory)
    const p = join(directory, validName(name))
    if (fs.has(p)) throw new ApiError(409, '该名称已存在，请使用其他名称')
    const n: Node = { path: p, directory: true, size: 0, mtime: now() }
    fs.set(p, n)
    return info(n)
  },
  async touch(directory, name) {
    await latency()
    needDir(directory)
    const p = join(directory, validName(name))
    if (fs.has(p)) throw new ApiError(409, '该名称已存在，请使用其他名称')
    const n: Node = { path: p, directory: false, size: 0, mtime: now(), content: '' }
    fs.set(p, n)
    return info(n)
  },
  async upload(directory, file, onProgress, signal) {
    needDir(directory)
    const name = validName(file.name)
    const p = join(directory, name)
    await sleep(250)
    if (fs.has(p)) throw new ApiError(409, `同名文件已存在：${name}`)
    if (file.size > 512 * 1024 ** 2) throw new ApiError(413, '单个文件不能超过 512 MiB')
    // 以 ~2.37 MB/s 的“虚拟速率”计时，真实时间压缩到 1.2–6 秒内
    const rate = 2.37 * 1024 * 1024 * (0.9 + Math.random() * 0.2)
    const virtualMs = Math.max(file.size / rate * 1000, 400)
    const realMs = Math.min(6000, Math.max(1200, virtualMs / 8))
    const steps = Math.ceil(realMs / 100)
    for (let i = 1; i <= steps; i++) {
      if (signal?.aborted) throw new ApiError(0, '已取消')
      await sleep(realMs / steps)
      const f = i / steps
      onProgress({ loaded: Math.round(file.size * f), total: file.size, elapsed: virtualMs * f })
    }
    const ext = extOf(name)
    const content = EDIT_EXTS.has(ext) && file.size <= 1024 * 1024 ? await file.text() : undefined
    const n: Node = { path: p, directory: false, size: file.size, mtime: now(), content }
    fs.set(p, n)
    storage.used += file.size
    return { status: 200, items: [info(n)] }
  },
  async rename(path, name) {
    await latency()
    const n = need(path)
    const target = join(parentOf(path), validName(name))
    if (target === path) return info(n)
    if (fs.has(target)) throw new ApiError(409, '该名称已存在，请使用其他名称')
    relocate(path, target)
    dropShares(path)
    return info(fs.get(target)!)
  },
  async move(path, directory, name) {
    await latency()
    need(path)
    needDir(directory)
    const target = join(directory, validName(name || baseName(path)))
    if (fs.has(target)) throw new ApiError(409, '该名称已存在，请使用其他名称')
    if (target === path || target.startsWith(path + '/')) throw new ApiError(400, '不能移动到自身子目录')
    relocate(path, target)
    dropShares(path)
    return info(fs.get(target)!)
  },
  async copy(path, directory, name) {
    await latency()
    const n = need(path)
    if (n.directory) throw new ApiError(400, '复制暂支持单文件')
    needDir(directory)
    const target = join(directory, validName(name || baseName(path)))
    if (fs.has(target)) throw new ApiError(409, '该名称已存在，请使用其他名称')
    const copy: Node = { ...n, path: target, mtime: now() }
    fs.set(target, copy)
    storage.used += n.size
    return info(copy)
  },
  async trash(path) {
    await latency()
    const n = need(path)
    const nodes = subtree(path)
    const size = n.directory ? nodes.reduce((s, x) => s + (x.directory ? 0 : x.size), 0) : n.size
    nodes.forEach((x) => fs.delete(x.path))
    const t = now()
    trash.unshift({ id: hex(20), path, name: baseName(path), directory: n.directory, size, deleted: t, expires: t + 30 * day, nodes })
    dropShares(path)
  },
  async readContent(path) {
    await latency()
    const n = need(path)
    if (n.directory) throw new ApiError(404, '文件不存在')
    const ext = extOf(path)
    if (!settings.extensions.includes(ext) && ext !== 'html' && ext !== 'htm') throw new ApiError(415, '该类型不支持在线预览')
    if (n.size > settings.max_mb * 1024 * 1024) throw new ApiError(413, '文件超过在线预览大小限制')
    if (n.content === undefined) throw new ApiError(415, '文件不是有效的 UTF-8 文本')
    return { path, name: baseName(path), ext, size: n.size, content: n.content, version: await version(n.content), editable: info(n).editable }
  },
  async saveContent(path, content, ver) {
    await sleep(350)
    const n = need(path)
    if (!info(n).editable) throw new ApiError(403, '文件未授权编辑或超过 1 MB')
    if ((await version(n.content ?? '')) !== ver) throw new ApiError(409, '文件已经被修改，请重新打开编辑器')
    n.content = content
    n.size = new TextEncoder().encode(content).length
    n.mtime = now()
    return { version: await version(content), size: n.size }
  },
  openUrl: (path) => `#mock-open/${encodeURI(path)}`,
  downloadUrl: (path) => `#mock-download/${encodeURI(path)}`,

  async listShares() {
    await latency()
    return { items: shares.map(({ token: _t, ...s }) => ({ ...s })), now: now() }
  },
  async createShare(path, duration, until) {
    await sleep(300)
    const n = need(path)
    let expires: number
    if (duration === 'permanent') expires = -1
    else if (duration === 'custom') {
      if (!until || Number.isNaN(Date.parse(until))) throw new ApiError(400, '请选择有效日期')
      expires = Math.floor(new Date(`${until}T23:59:59`).getTime() / 1000)
      if (expires <= now()) throw new ApiError(400, '日期已过期')
    } else {
      const h = Number(duration)
      if (!(h >= 1 && h <= 720)) throw new ApiError(400, '无效有效期')
      expires = now() + h * 3600
    }
    const s = mkShare(path, expires, now())
    s.directory = n.directory
    shares.unshift(s)
    return { id: s.id, path, expires, url: s.url, download_url: s.download_url }
  },
  async revokeShare(id) {
    await latency()
    const i = shares.findIndex((s) => s.id === id)
    if (i >= 0) shares.splice(i, 1)
  },

  async listTrash() {
    await latency()
    return { items: trash.map(({ nodes: _n, ...t }) => ({ ...t })) }
  },
  async restoreTrash(ids) {
    await sleep(300)
    const done: string[] = []
    const errors: { id: string; error: string }[] = []
    for (const id of ids) {
      const i = trash.findIndex((t) => t.id === id)
      if (i < 0) { errors.push({ id, error: '项目不存在' }); continue }
      const t = trash[i]
      if (fs.has(t.path)) { errors.push({ id, error: `原位置已有同名文件：${t.name}` }); continue }
      const parent = parentOf(t.path)
      if (parent && !fs.get(parent)?.directory) { errors.push({ id, error: `原目录不存在：${parent}` }); continue }
      t.nodes.forEach((n) => fs.set(n.path, n))
      trash.splice(i, 1)
      done.push(id)
    }
    return { done, errors }
  },
  async purgeTrash(ids) {
    await sleep(300)
    const done: string[] = []
    for (const id of ids) {
      const i = trash.findIndex((t) => t.id === id)
      if (i < 0) continue
      storage.used = Math.max(0, storage.used - (trash[i].size ?? 0))
      trash.splice(i, 1)
      done.push(id)
    }
    return { done, errors: [] }
  },

  async getSettings() {
    await latency()
    return { settings: { ...settings, extensions: [...settings.extensions] }, supported: [...new Set([...SUPPORTED, ...settings.extensions])].sort() }
  },
  async saveSettings(s) {
    await sleep(200)
    Object.assign(settings, {
      ...s,
      extensions: [...new Set(s.extensions.map((x) => x.toLowerCase().replace(/^\./, '')).filter((x) => /^[a-z0-9_+-]{1,32}$/.test(x)))].sort(),
      max_mb: Math.max(1, Math.min(50, Math.round(s.max_mb) || 5)),
      font_size: Math.max(12, Math.min(22, Math.round(s.font_size) || 14)),
    })
    return { settings: { ...settings, extensions: [...settings.extensions] } }
  },
}
