<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Download, Eye, List, LoaderCircle, Lock, Save, X } from 'lucide-vue-next'
import FileIcon from './FileIcon.vue'
import CodeEditor from './CodeEditor.vue'
import { api, type FileContent, type FileItem } from '@/api'
import { loadSettings, state } from '@/store'
import { toast } from '@/composables/useToast'
import { outline } from '@/utils/highlight'
import { formatSize } from '@/utils/format'

const props = defineProps<{ item: FileItem }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const file = ref<FileContent | null>(null)
const text = ref('')
const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const tab = ref<'preview' | 'outline'>('preview')
const mobilePane = ref<'code' | 'preview'>('code')
const editor = ref<InstanceType<typeof CodeEditor>>()

const dirty = computed(() => !!file.value && text.value !== file.value.content)
const isHtml = computed(() => /^html?$/.test(props.item.ext))
const isMd = computed(() => /^(md|markdown)$/.test(props.item.ext))
const outlineItems = computed(() => (tab.value === 'outline' ? outline(text.value, props.item.ext) : []))
// 预览沙箱：禁止脚本与网络请求，与后端 CSP 一致
const srcdoc = computed(
  () => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'"><style>body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#14213d;padding:4px 8px;line-height:1.6}h1{font-size:26px;margin:.4em 0}</style>` + text.value,
)
const mdHtml = computed(() => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return text.value
    .split('\n')
    .map((l) => {
      const h = /^(#{1,6}) (.*)/.exec(l)
      if (h) return `<h${h[1].length}>${esc(h[2])}</h${h[1].length}>`
      if (/^\s*[-*] /.test(l)) return `<li>${esc(l.replace(/^\s*[-*] /, ''))}</li>`
      return l.trim() ? `<p>${esc(l).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')}</p>` : ''
    })
    .join('')
})

onMounted(async () => {
  try {
    await loadSettings()
    file.value = await api.readContent(props.item.path)
    text.value = file.value.content
  } catch (e) {
    loadError.value = (e as Error).message
  } finally {
    loading.value = false
  }
  window.addEventListener('beforeunload', guard)
  document.addEventListener('keydown', onEsc)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', guard)
  document.removeEventListener('keydown', onEsc)
})
function guard(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault()
}
function onEsc(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

async function save() {
  if (!file.value || !file.value.editable || saving.value) return
  if (!dirty.value) { toast.info('尚未修改'); return }
  saving.value = true
  try {
    const r = await api.saveContent(props.item.path, text.value, file.value.version)
    file.value = { ...file.value, content: text.value, version: r.version, size: r.size }
    toast('已保存')
    emit('saved')
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    saving.value = false
  }
}

function download() {
  if (api.mock) {
    const blob = new Blob([text.value], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = props.item.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  } else window.open(api.downloadUrl(props.item.path), '_blank', 'noopener')
}

function close() {
  if (dirty.value && !confirm('有未保存的修改，确定关闭？')) return
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/40 sm:items-center sm:p-4" @mousedown.self="close">
      <div role="dialog" aria-modal="true" :aria-label="item.name" class="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-white shadow-modal sm:h-[86vh] sm:rounded-2xl">
        <header class="flex shrink-0 items-center gap-2.5 border-b border-line px-4 py-3 sm:px-5">
          <FileIcon :name="item.name" size="sm" />
          <h2 class="min-w-0 truncate text-[17px] font-bold">{{ item.name }}</h2>
          <span v-if="file && !file.editable" class="hidden shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-ink-500 sm:inline-flex">
            <Lock class="h-3 w-3" /> 只读
          </span>
          <span v-else-if="dirty" class="hidden shrink-0 items-center gap-1.5 text-xs text-amber-600 sm:inline-flex">
            <span class="h-1.5 w-1.5 rounded-full bg-amber-500" /> 有未保存修改
          </span>
          <div class="ml-auto flex items-center gap-2">
            <button type="button" class="btn-primary btn-sm" :disabled="!file?.editable || saving" :title="file?.editable ? 'Ctrl+S' : '文件未授权在线编辑'" @click="save">
              <LoaderCircle v-if="saving" class="h-4 w-4 animate-spin" />
              <Save v-else class="h-4 w-4" /> 保存
            </button>
            <button type="button" class="btn-outline btn-sm" @click="download"><Download class="h-4 w-4" /> <span class="hidden sm:inline">下载</span></button>
            <button type="button" class="ml-1 rounded-md p-1 text-ink-500 hover:bg-slate-100 hover:text-ink-900" aria-label="关闭" @click="close">
              <X class="h-5 w-5" />
            </button>
          </div>
        </header>

        <div v-if="loading" class="flex flex-1 items-center justify-center text-ink-500">
          <LoaderCircle class="mr-2 h-5 w-5 animate-spin" /> 正在加载…
        </div>
        <div v-else-if="loadError" class="flex flex-1 flex-col items-center justify-center gap-3 text-ink-500">
          <p>{{ loadError }}</p>
          <button type="button" class="btn-outline btn-sm" @click="download"><Download class="h-4 w-4" /> 下载文件</button>
        </div>
        <template v-else>
          <!-- 移动端在代码与预览间切换 -->
          <div class="flex shrink-0 border-b border-line lg:hidden">
            <button v-for="p in (['code', 'preview'] as const)" :key="p" type="button" class="flex-1 py-2 text-sm" :class="mobilePane === p ? 'border-b-2 border-brand-600 font-semibold text-brand-600' : 'text-ink-500'" @click="mobilePane = p">
              {{ p === 'code' ? '代码' : '预览' }}
            </button>
          </div>
          <div class="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div class="min-h-0 lg:block" :class="mobilePane === 'code' ? 'block' : 'hidden'">
              <CodeEditor
                ref="editor"
                v-model="text"
                :ext="item.ext"
                :readonly="!file?.editable"
                :theme="state.settings?.theme"
                :font-size="state.settings?.font_size"
                :line-numbers="state.settings?.line_numbers"
                :highlight="state.settings?.highlight"
                @save="save"
              />
            </div>
            <div class="min-h-0 flex-col border-l border-line lg:flex" :class="mobilePane === 'preview' ? 'flex' : 'hidden'">
              <div class="flex shrink-0 border-b border-line">
                <button type="button" class="flex flex-1 items-center justify-center gap-1.5 py-3 text-sm transition" :class="tab === 'preview' ? 'border-b-2 border-brand-600 font-semibold text-brand-600' : 'text-ink-700 hover:text-ink-900'" @click="tab = 'preview'">
                  <Eye class="h-4 w-4" /> 预览
                </button>
                <button type="button" class="flex flex-1 items-center justify-center gap-1.5 py-3 text-sm transition" :class="tab === 'outline' ? 'border-b-2 border-brand-600 font-semibold text-brand-600' : 'text-ink-700 hover:text-ink-900'" @click="tab = 'outline'">
                  <List class="h-4 w-4" /> 大纲
                </button>
              </div>
              <div class="min-h-0 flex-1 overflow-auto scrollbar-thin">
                <template v-if="tab === 'preview'">
                  <iframe v-if="isHtml" :srcdoc="srcdoc" sandbox="" class="h-full w-full bg-white" title="HTML 预览" />
                  <article v-else-if="isMd" class="prose-md px-5 py-4 text-sm leading-7" v-html="mdHtml" />
                  <pre v-else class="whitespace-pre-wrap break-words px-5 py-4 font-mono text-[13px] leading-6 text-ink-700">{{ text }}</pre>
                </template>
                <ul v-else class="px-3 py-3">
                  <li v-for="(o, i) in outlineItems" :key="i">
                    <button type="button" class="flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-sm hover:bg-slate-50" :style="{ paddingLeft: `${(o.level - 1) * 14 + 8}px` }" @click="mobilePane = 'code'; editor?.scrollToLine(o.line)">
                      <span class="shrink-0 rounded bg-brand-50 px-1.5 text-[11px] font-semibold text-brand-600">{{ isHtml || isMd ? `H${o.level}` : 'L' + o.line }}</span>
                      <span class="truncate">{{ o.text }}</span>
                    </button>
                  </li>
                  <li v-if="!outlineItems.length" class="px-2 py-6 text-center text-sm text-ink-400">暂无标题</li>
                </ul>
              </div>
              <div class="shrink-0 border-t border-line px-4 py-2 text-xs text-ink-400">{{ formatSize(file?.size ?? 0) }} · {{ text.split('\n').length }} 行</div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.prose-md :deep(h1) { font-size: 1.6em; font-weight: 700; margin: 0.3em 0 0.5em; }
.prose-md :deep(h2) { font-size: 1.3em; font-weight: 700; margin: 0.8em 0 0.4em; }
.prose-md :deep(h3) { font-size: 1.1em; font-weight: 700; margin: 0.6em 0 0.3em; }
.prose-md :deep(li) { list-style: disc; margin-left: 1.3em; }
.prose-md :deep(code) { background: #f1f5f9; border-radius: 4px; padding: 0 4px; font-size: 0.9em; }
</style>
