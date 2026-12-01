/** 与后端 api.py 返回结构一一对应的类型定义 */
export interface Session {
  authenticated: boolean
  user: string | null
  csrf: string
  edit_enabled: boolean
}

export interface FileItem {
  name: string
  path: string
  directory: boolean
  ext: string
  /** 字节数；目录为 null */
  size: number | null
  /** Unix 秒 */
  mtime: number
  previewable: boolean
  textual: boolean
  editable: boolean
  /** 目录内项目数 */
  count?: number | null
}

export interface Crumb { name: string; path: string }
export interface Storage { used: number; total: number }

export interface Listing {
  path: string
  crumbs: Crumb[]
  items: FileItem[]
  storage: Storage
  writable: boolean
}

export interface FileContent {
  path: string
  name: string
  ext: string
  size: number
  content: string
  version: string
  editable: boolean
}

/** permanent=永久有效，custom=自定义截止日期，数字字符串=小时数（1–720） */
export type ShareDuration = 'permanent' | 'custom' | `${number}`

export interface ShareItem {
  id: string
  path: string
  name: string
  directory: boolean
  /** -1 表示永久有效 */
  expires: number
  created: number | null
  url: string
  download_url: string | null
}

export interface ShareCreated {
  id: string
  path: string
  expires: number
  url: string
  download_url: string | null
}

export interface TrashItem {
  id: string
  path: string
  name: string
  directory: boolean
  size: number | null
  deleted: number
  expires: number | null
}

export interface BatchResult { done: string[]; errors: { id: string; error: string }[] }

export interface PreviewSettings {
  extensions: string[]
  max_mb: number
  theme: 'dark' | 'light'
  mode: 'auto' | 'download'
  font_size: number
  highlight: boolean
  line_numbers: boolean
}

export interface SettingsPayload { settings: PreviewSettings; supported: string[] }

export interface UploadProgress {
  loaded: number
  total: number
  /** 已用毫秒 */
  elapsed: number
}

export interface UploadResult { status: number; items: FileItem[] }

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export interface FileApi {
  readonly mock: boolean
  session(): Promise<Session>
  login(username: string, password: string): Promise<Session>
  logout(): Promise<void>

  list(path: string): Promise<Listing>
  mkdir(directory: string, name: string): Promise<FileItem>
  touch(directory: string, name: string): Promise<FileItem>
  upload(directory: string, file: File, onProgress: (p: UploadProgress) => void, signal?: AbortSignal): Promise<UploadResult>
  rename(path: string, name: string): Promise<FileItem>
  move(path: string, directory: string, name?: string): Promise<FileItem>
  copy(path: string, directory: string, name?: string): Promise<FileItem>
  trash(path: string): Promise<void>
  readContent(path: string): Promise<FileContent>
  saveContent(path: string, content: string, version: string): Promise<{ version: string; size: number }>
  /** 直接打开（预览 / 浏览器内联）地址 */
  openUrl(path: string): string
  downloadUrl(path: string): string

  listShares(): Promise<{ items: ShareItem[]; now: number }>
  createShare(path: string, duration: ShareDuration, until?: string): Promise<ShareCreated>
  revokeShare(id: string): Promise<void>

  listTrash(): Promise<{ items: TrashItem[] }>
  restoreTrash(ids: string[]): Promise<BatchResult>
  purgeTrash(ids: string[]): Promise<BatchResult>

  getSettings(): Promise<SettingsPayload>
  saveSettings(s: PreviewSettings): Promise<{ settings: PreviewSettings }>
}
