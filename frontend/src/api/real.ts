import { http, setCsrf } from './http'
import type { FileApi, Session } from './types'

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/')

/** 对接 itjhDev/private-file-browser-oss 后端（api.py，挂载于 /_api）的实现 */
export const realApi: FileApi = {
  mock: false,

  async session() {
    const { data } = await http.get<Session>('/session')
    setCsrf(data.csrf)
    return data
  },
  async login(username, password) {
    // 先确保拿到 CSRF
    await realApi.session()
    const { data } = await http.post<Session>('/login', { username, password })
    setCsrf(data.csrf)
    return data
  },
  async logout() {
    await http.post('/logout')
  },

  async list(path) {
    return (await http.get('/files', { params: { path } })).data
  },
  async mkdir(directory, name) {
    return (await http.post('/files/mkdir', { directory, name })).data
  },
  async touch(directory, name) {
    return (await http.post('/files/touch', { directory, name })).data
  },
  async upload(directory, file, onProgress, signal) {
    const form = new FormData()
    form.append('directory', directory)
    form.append('files', file, file.name)
    const start = performance.now()
    const res = await http.post('/files/upload', form, {
      signal,
      timeout: 0,
      onUploadProgress: (e) => onProgress({ loaded: e.loaded, total: e.total ?? file.size, elapsed: performance.now() - start }),
    })
    onProgress({ loaded: file.size, total: file.size, elapsed: performance.now() - start })
    return { status: res.status, items: res.data.items }
  },
  async rename(path, name) {
    return (await http.post('/files/rename', { path, name })).data
  },
  async move(path, directory, name) {
    return (await http.post('/files/move', { path, directory, name })).data
  },
  async copy(path, directory, name) {
    return (await http.post('/files/copy', { path, directory, name })).data
  },
  async trash(path) {
    await http.post('/files/trash', { path })
  },
  async readContent(path) {
    return (await http.get('/files/content', { params: { path } })).data
  },
  async saveContent(path, content, version) {
    return (await http.put('/files/content', { path, content, version })).data
  },
  openUrl: (path) => `/${encodePath(path)}`,
  downloadUrl: (path) => `/${encodePath(path)}?download=1`,

  async listShares() {
    return (await http.get('/shares')).data
  },
  async createShare(path, duration, until) {
    return (await http.post('/shares', { path, duration, until })).data
  },
  async revokeShare(id) {
    await http.delete(`/shares/${encodeURIComponent(id)}`)
  },

  async listTrash() {
    return (await http.get('/trash')).data
  },
  async restoreTrash(ids) {
    return (await http.post('/trash/restore', { ids })).data
  },
  async purgeTrash(ids) {
    return (await http.post('/trash/purge', { ids })).data
  },

  async getSettings() {
    return (await http.get('/settings')).data
  },
  async saveSettings(settings) {
    return (await http.put('/settings', settings)).data
  },
}
