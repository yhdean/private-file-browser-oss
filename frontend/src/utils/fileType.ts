export type FileKind = 'folder' | 'code' | 'text' | 'image' | 'video' | 'audio' | 'archive' | 'pdf' | 'other'

const CODE = new Set(['html', 'htm', 'xml', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'vue', 'py', 'sh', 'bash', 'zsh', 'go', 'java', 'c', 'h', 'cpp', 'hpp', 'rs', 'rb', 'php', 'css', 'scss', 'less', 'sql'])
const TEXT = new Set(['txt', 'md', 'markdown', 'yaml', 'yml', 'json', 'csv', 'tsv', 'log', 'ini', 'conf', 'toml', 'env', 'properties'])
const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'])
const VIDEO = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi'])
const AUDIO = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a'])
const ARCHIVE = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz'])

export function fileKind(name: string, directory = false): FileKind {
  if (directory) return 'folder'
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  if (CODE.has(ext)) return 'code'
  if (TEXT.has(ext)) return 'text'
  if (IMAGE.has(ext)) return 'image'
  if (VIDEO.has(ext)) return 'video'
  if (AUDIO.has(ext)) return 'audio'
  if (ARCHIVE.has(ext)) return 'archive'
  if (ext === 'pdf') return 'pdf'
  return 'other'
}

export function languageOf(ext: string): 'html' | 'yaml' | 'json' | 'markdown' | 'css' | 'code' | 'plain' {
  if (['html', 'htm', 'xml', 'svg', 'vue'].includes(ext)) return 'html'
  if (['yaml', 'yml', 'toml', 'ini', 'conf', 'properties', 'env'].includes(ext)) return 'yaml'
  if (ext === 'json') return 'json'
  if (['md', 'markdown'].includes(ext)) return 'markdown'
  if (['css', 'scss', 'less'].includes(ext)) return 'css'
  if (['txt', 'log', 'csv', 'tsv'].includes(ext)) return 'plain'
  return 'code'
}
