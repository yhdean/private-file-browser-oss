<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Check, ChevronRight, CloudUpload, Copy, Download, Ellipsis, ExternalLink, FilePlus, FolderInput, FolderOpen,
  FolderPlus, LoaderCircle, Pencil, Search, Share2, Trash2, Upload, X,
} from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
import FileIcon from '@/components/FileIcon.vue'
import CheckBox from '@/components/CheckBox.vue'
import NameDialog from '@/components/NameDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UploadModal from '@/components/UploadModal.vue'
import ShareModal from '@/components/ShareModal.vue'
import EditorModal from '@/components/EditorModal.vue'
import MoveDialog from '@/components/MoveDialog.vue'
import { api, type Crumb, type FileItem } from '@/api'
import { loadSettings, state } from '@/store'
import { toast } from '@/composables/useToast'
import { formatDate, formatSize } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const dir = computed(() => (typeof route.query.path === 'string' ? route.query.path : ''))
const items = ref<FileItem[]>([])
const crumbs = ref<Crumb[]>([])
const writable = ref(true)
const loading = ref(false)
const loadError = ref('')

const query = ref('')
const mobileSearch = ref(false)
type SortKey = 'name' | 'size' | 'mtime'
const sort = reactive<{ key: SortKey; asc: boolean }>({ key: 'name', asc: true })
const selected = ref(new Set<string>())

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const r = await api.list(dir.value)
    items.value = r.items
    crumbs.value = r.crumbs
    writable.value = r.writable
    state.storage = r.storage
    // 清理已不存在的选择
    selected.value = new Set([...selected.value].filter((p) => r.items.some((i) => i.path === p)))
  } catch (e) {
    loadError.value = (e as Error).message
    items.value = []
  } finally {
    loading.value = false
  }
}
watch(dir, () => {
  selected.value = new Set()
  query.value = ''
  cancelRename()
  load()
})
onMounted(() => {
  load()
  loadSettings().catch(() => {})
  document.addEventListener('mousedown', closeMenu)
})
onBeforeUnmount(() => document.removeEventListener('mousedown', closeMenu))

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q ? items.value.filter((i) => i.name.toLowerCase().includes(q)) : [...items.value]
  const dirFirst = (a: FileItem, b: FileItem) => Number(b.directory) - Number(a.directory)
  const cmp: Record<SortKey, (a: FileItem, b: FileItem) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }),
    size: (a, b) => (a.size ?? -1) - (b.size ?? -1),
    mtime: (a, b) => a.mtime - b.mtime,
  }
  return list.sort((a, b) => dirFirst(a, b) || cmp[sort.key](a, b) * (sort.asc ? 1 : -1))
})
function sortBy(k: SortKey) {
  if (sort.key === k) sort.asc = !sort.asc
  else { sort.key = k; sort.asc = true }
}

const allChecked = computed(() => visible.value.length > 0 && visible.value.every((i) => selected.value.has(i.path)))
const someChecked = computed(() => visible.value.some((i) => selected.value.has(i.path)))
function toggleAll(v: boolean) {
  selected.value = new Set(v ? visible.value.map((i) => i.path) : [])
}
function toggle(p: string, v: boolean) {
  const s = new Set(selected.value)
  if (v) s.add(p)
  else s.delete(p)
  selected.value = s
}

function go(path: string) {
  router.push({ name: 'files', query: path ? { path } : {} })
}

/* ------------------------------ 打开文件 ------------------------------ */
const editing = ref<FileItem | null>(null)
function openItem(it: FileItem) {
  if (renaming.value === it.path) return
  if (it.directory) return go(it.path)
  if (state.settings?.mode === 'download') return download(it)
  if (it.textual) { editing.value = it; return }
  if (api.mock) { toast.info('演示模式：不提供该类型文件的在线预览'); return }
  window.open(it.previewable ? api.openUrl(it.path) : api.downloadUrl(it.path), '_blank', 'noopener')
}
function download(it: FileItem) {
  if (api.mock) { toast.info(`演示模式：已模拟下载「${it.name}」`); return }
  window.open(api.downloadUrl(it.path), '_blank', 'noopener')
}

/* ------------------------------ 行内重命名 ------------------------------ */
const renaming = ref<string | null>(null)
const renameValue = ref('')
const renameError = ref('')
const renameBusy = ref(false)
const renameInput = ref<HTMLInputElement[]>()
async function startRename(it: FileItem) {
  closeMenu()
  if (window.matchMedia('(max-width: 767px)').matches) {
    dialog.value = { kind: 'rename', item: it }
    return
  }
  renaming.value = it.path
  renameValue.value = it.name
  renameError.value = ''
  await nextTick()
  const el = renameInput.value?.[0]
  el?.focus()
  const dot = it.name.lastIndexOf('.')
  el?.setSelectionRange(0, !it.directory && dot > 0 ? dot : it.name.length)
}
function cancelRename() {
  renaming.value = null
  renameError.value = ''
}
async function commitRename(it: FileItem) {
  const name = renameValue.value.trim()
  if (!name) { renameError.value = '请输入名称'; return }
  if (name === it.name) return cancelRename()
  if (items.value.some((i) => i.name === name && i.path !== it.path)) {
    renameError.value = '该名称已存在，请使用其他名称'
    return
  }
  renameBusy.value = true
  try {
    await api.rename(it.path, name)
    cancelRename()
    toast('重命名成功')
    load()
  } catch (e) {
    renameError.value = (e as Error).message
  } finally {
    renameBusy.value = false
  }
}

/* ------------------------------ 弹窗 ------------------------------ */
type Dialog =
  | { kind: 'mkdir' } | { kind: 'touch' } | { kind: 'rename'; item: FileItem }
  | { kind: 'share'; item: FileItem } | { kind: 'trash'; items: FileItem[] }
  | { kind: 'move' | 'copy'; item: FileItem }
const dialog = ref<Dialog | null>(null)
const trashBusy = ref(false)

async function createItem(kind: 'mkdir' | 'touch', name: string) {
  await (kind === 'mkdir' ? api.mkdir : api.touch)(dir.value, name)
  toast(kind === 'mkdir' ? '文件夹已创建' : '文件已创建')
  load()
}
async function renameViaDialog(it: FileItem, name: string) {
  if (name === it.name) return
  await api.rename(it.path, name)
  toast('重命名成功')
  load()
}
async function confirmTrash(list: FileItem[]) {
  trashBusy.value = true
  let ok = 0
  for (const it of list) {
    try {
      await api.trash(it.path)
      ok++
    } catch (e) {
      toast.error(`${it.name}：${(e as Error).message}`)
    }
  }
  trashBusy.value = false
  dialog.value = null
  selected.value = new Set()
  if (ok) toast(`已将 ${ok} 个项目移至回收站`)
  load()
}
function renameSubmit(name: string) {
  const d = dialog.value
  return d?.kind === 'rename' ? renameViaDialog(d.item, name) : Promise.resolve()
}
function trashSubmit() {
  const d = dialog.value
  if (d?.kind === 'trash') confirmTrash(d.items)
}
const selectedItems = computed(() => items.value.filter((i) => selected.value.has(i.path)))

/* ------------------------------ 更多菜单 ------------------------------ */
const menuFor = ref<string | null>(null)
function closeMenu(e?: MouseEvent) {
  if (e && (e.target as HTMLElement).closest('[data-row-menu]')) return
  menuFor.value = null
}

/* ------------------------------ 上传 ------------------------------ */
const fileInput = ref<HTMLInputElement>()
const uploadFiles = ref<File[] | null>(null)
const dragging = ref(false)
let dragDepth = 0
function pickFiles() {
  fileInput.value?.click()
}
function startUpload(list: FileList | File[] | null | undefined) {
  const files = Array.from(list ?? [])
  if (!files.length) return
  if (files.length > 50) { toast.error('每次最多上传 50 个文件'); return }
  const tooBig = files.find((f) => f.size > 512 * 1024 * 1024)
  if (tooBig) { toast.error(`「${tooBig.name}」超过 512 MiB 上传限制`); return }
  uploadFiles.value = files
}
function onPicked(e: Event) {
  const input = e.target as HTMLInputElement
  startUpload(input.files)
  input.value = ''
}
function onDragEnter(e: DragEvent) {
  if (!e.dataTransfer?.types.includes('Files')) return
  dragDepth++
  dragging.value = true
}
function onDragLeave() {
  dragDepth = Math.max(0, dragDepth - 1)
  if (!dragDepth) dragging.value = false
}
function onDrop(e: DragEvent) {
  dragDepth = 0
  dragging.value = false
  startUpload(e.dataTransfer?.files)
}

const meta = (it: FileItem) => (it.directory ? `${it.count ?? 0} 项` : formatSize(it.size))
</script>

<template>
  <div
    class="relative flex min-h-full flex-col"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDrop"
  >
    <!-- 标题 + 搜索 -->
    <PageHeader title="我的文件">
      <label class="relative hidden md:block">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        <input v-model="query" class="input h-9 w-[260px] pl-9" placeholder="搜索文件或文件夹" type="search" />
      </label>
      <button type="button" class="rounded-md p-1.5 text-ink-700 hover:bg-slate-100 md:hidden" aria-label="搜索" @click="mobileSearch = !mobileSearch">
        <X v-if="mobileSearch" class="h-5 w-5" />
        <Search v-else class="h-5 w-5" />
      </button>
    </PageHeader>
    <div v-if="mobileSearch" class="px-4 pt-3 md:hidden">
      <label class="relative block">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        <input v-model="query" class="input h-9 pl-9" placeholder="搜索文件或文件夹" type="search" autofocus />
      </label>
    </div>

    <!-- 工具栏 -->
    <div class="flex flex-wrap items-center gap-2 px-4 pt-4 md:gap-3 lg:px-6 lg:pt-5">
      <button type="button" class="btn-primary btn-sm md:h-9 md:px-5" :disabled="!writable" @click="pickFiles">
        <Upload class="h-4 w-4" /> 上传
      </button>
      <button type="button" class="btn-outline btn-sm md:h-9 md:px-4" :disabled="!writable" @click="dialog = { kind: 'mkdir' }">
        <FolderPlus class="h-4 w-4" /> 新建文件夹
      </button>
      <button type="button" class="btn-outline btn-sm md:h-9 md:px-4" :disabled="!writable" @click="dialog = { kind: 'touch' }">
        <FilePlus class="h-4 w-4" /> 新建文件
      </button>
      <Transition name="fade">
        <div v-if="selected.size" class="flex w-full items-center gap-2 md:ml-auto md:w-auto">
          <span class="text-[13px] text-ink-500">已选择 {{ selected.size }} 项</span>
          <button type="button" class="btn-danger-outline btn-sm" @click="dialog = { kind: 'trash', items: selectedItems }">
            <Trash2 class="h-4 w-4" /> 删除
          </button>
          <button type="button" class="btn-outline btn-sm" @click="selected = new Set()">取消选择</button>
        </div>
      </Transition>
      <input ref="fileInput" type="file" multiple class="hidden" @change="onPicked" />
    </div>

    <!-- 面包屑 -->
    <nav v-if="crumbs.length" class="flex flex-wrap items-center gap-1 px-4 pt-3 text-[13px] lg:px-6" aria-label="路径">
      <button type="button" class="rounded px-1 text-brand-600 hover:bg-brand-50" @click="go('')">我的文件</button>
      <template v-for="(c, i) in crumbs" :key="c.path">
        <ChevronRight class="h-3.5 w-3.5 text-ink-400" />
        <button v-if="i < crumbs.length - 1" type="button" class="rounded px-1 text-brand-600 hover:bg-brand-50" @click="go(c.path)">{{ c.name }}</button>
        <span v-else class="px-1 font-medium text-ink-900">{{ c.name }}</span>
      </template>
    </nav>

    <!-- 桌面端表格 -->
    <div class="hidden px-6 pb-6 pt-3 md:block">
      <table class="w-full table-fixed border-collapse">
        <colgroup>
          <col class="w-11" />
          <col />
          <col class="w-[110px]" />
          <col class="w-[170px]" />
          <col class="w-[300px]" />
        </colgroup>
        <thead>
          <tr class="border-b border-line">
            <th class="th pl-1"><CheckBox :model-value="allChecked" :indeterminate="someChecked" label="全选" @update:model-value="toggleAll" /></th>
            <th class="th">
              <button type="button" class="inline-flex items-center gap-1.5" @click="sortBy('name')">
                名称 <span v-if="sort.key === 'name'" class="text-[10px] text-ink-700">{{ sort.asc ? '▲' : '▼' }}</span>
              </button>
            </th>
            <th class="th">
              <button type="button" class="inline-flex items-center gap-1.5" @click="sortBy('size')">
                大小 <span v-if="sort.key === 'size'" class="text-[10px]">{{ sort.asc ? '▲' : '▼' }}</span>
              </button>
            </th>
            <th class="th">
              <button type="button" class="inline-flex items-center gap-1.5" @click="sortBy('mtime')">
                修改时间 <span v-if="sort.key === 'mtime'" class="text-[10px]">{{ sort.asc ? '▲' : '▼' }}</span>
              </button>
            </th>
            <th class="th"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="it in visible"
            :key="it.path"
            class="group border-b border-line transition-colors"
            :class="selected.has(it.path) ? 'bg-brand-50/60' : 'hover:bg-slate-50/70'"
          >
            <td class="td pl-1"><CheckBox :model-value="selected.has(it.path)" :label="`选择 ${it.name}`" @update:model-value="toggle(it.path, $event)" /></td>
            <td class="td">
              <div v-if="renaming === it.path" class="py-1.5">
                <div class="flex items-center gap-2">
                  <FileIcon :name="it.name" :directory="it.directory" />
                  <input
                    ref="renameInput"
                    v-model="renameValue"
                    class="h-8 min-w-0 flex-1 rounded-md border bg-white px-2.5 text-[13px] outline-none"
                    :class="renameError ? 'border-red-400 ring-2 ring-red-100' : 'border-brand-500 ring-2 ring-brand-100'"
                    spellcheck="false"
                    @input="renameError = ''"
                    @keydown.enter.prevent="commitRename(it)"
                    @keydown.esc.prevent="cancelRename"
                  />
                  <button type="button" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-600 text-white hover:bg-brand-700" aria-label="确认重命名" :disabled="renameBusy" @click="commitRename(it)">
                    <LoaderCircle v-if="renameBusy" class="h-4 w-4 animate-spin" />
                    <Check v-else class="h-4 w-4" :stroke-width="2.5" />
                  </button>
                  <button type="button" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-500 hover:bg-slate-100" aria-label="取消重命名" @click="cancelRename">
                    <X class="h-4 w-4" />
                  </button>
                </div>
                <p v-if="renameError" class="ml-9 mt-1 flex items-center gap-1 text-xs text-red-500">
                  <span class="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">!</span>
                  {{ renameError }}
                </p>
              </div>
              <button v-else type="button" class="flex w-full min-w-0 items-center gap-3 text-left" :title="it.name" @click="openItem(it)" @dblclick.prevent>
                <FileIcon :name="it.name" :directory="it.directory" />
                <span class="truncate text-[14px] font-semibold text-ink-900 hover:text-brand-600">{{ it.name }}</span>
              </button>
            </td>
            <td class="td tabular-nums">{{ it.directory ? '–' : formatSize(it.size) }}</td>
            <td class="td tabular-nums">{{ formatDate(it.mtime) }}</td>
            <td class="td">
              <div class="flex items-center justify-end gap-5">
                <button type="button" class="link-action" @click="startRename(it)"><Pencil class="h-3.5 w-3.5" /> 重命名</button>
                <button type="button" class="link-action" @click="dialog = { kind: 'share', item: it }"><Share2 class="h-3.5 w-3.5" /> 分享</button>
                <button type="button" class="link-action !text-red-500 hover:!text-red-600" @click="dialog = { kind: 'trash', items: [it] }"><Trash2 class="h-3.5 w-3.5" /> 删除</button>
                <div class="relative" data-row-menu>
                  <button type="button" class="rounded p-0.5 text-ink-400 hover:bg-slate-100 hover:text-ink-900" aria-label="更多操作" @click="menuFor = menuFor === it.path ? null : it.path">
                    <Ellipsis class="h-4 w-4" />
                  </button>
                  <Transition name="pop">
                    <div v-if="menuFor === it.path" class="absolute right-0 top-7 z-30 w-40 overflow-hidden rounded-xl border border-line bg-white py-1 text-[13px] shadow-modal">
                      <button v-if="it.directory" type="button" class="menu-item" @click="menuFor = null; go(it.path)"><FolderOpen class="h-4 w-4" /> 打开</button>
                      <template v-else>
                        <button type="button" class="menu-item" @click="menuFor = null; openItem(it)"><ExternalLink class="h-4 w-4" /> {{ it.textual ? '预览 / 编辑' : '打开' }}</button>
                        <button type="button" class="menu-item" @click="menuFor = null; download(it)"><Download class="h-4 w-4" /> 下载</button>
                      </template>
                      <button type="button" class="menu-item" @click="menuFor = null; dialog = { kind: 'move', item: it }"><FolderInput class="h-4 w-4" /> 移动到…</button>
                      <button v-if="!it.directory" type="button" class="menu-item" @click="menuFor = null; dialog = { kind: 'copy', item: it }"><Copy class="h-4 w-4" /> 复制到…</button>
                    </div>
                  </Transition>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="loading && !items.length" class="flex items-center justify-center py-16 text-ink-400"><LoaderCircle class="mr-2 h-5 w-5 animate-spin" /> 加载中…</div>
      <div v-else-if="loadError" class="py-16 text-center text-sm text-red-500">{{ loadError }}</div>
      <div v-else-if="!visible.length" class="flex flex-col items-center py-16 text-ink-400">
        <FolderOpen class="mb-2 h-10 w-10" :stroke-width="1.3" />
        <p class="text-sm">{{ query ? '没有匹配的文件或文件夹' : '文件夹为空，拖拽文件到此处即可上传' }}</p>
      </div>
    </div>

    <!-- 移动端列表 -->
    <ul class="px-4 pb-6 pt-2 md:hidden">
      <li v-for="it in visible" :key="it.path" class="flex items-center gap-3 border-b border-line py-3">
        <CheckBox v-if="selected.size" :model-value="selected.has(it.path)" @update:model-value="toggle(it.path, $event)" />
        <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" @click="openItem(it)" @contextmenu.prevent="toggle(it.path, !selected.has(it.path))">
          <FileIcon :name="it.name" :directory="it.directory" />
          <span class="min-w-0">
            <span class="block truncate text-[13px] font-semibold">{{ it.name }}</span>
            <span class="mt-0.5 block truncate text-[11px] text-ink-500">{{ meta(it) }} · {{ formatDate(it.mtime) }}</span>
          </span>
        </button>
        <div class="flex shrink-0 items-center gap-2.5">
          <button type="button" class="link-action !gap-0.5 !text-[11px]" @click="startRename(it)"><Pencil class="h-3 w-3" />重命名</button>
          <button type="button" class="link-action !gap-0.5 !text-[11px]" @click="dialog = { kind: 'share', item: it }"><Share2 class="h-3 w-3" />分享</button>
          <button type="button" class="link-action !gap-0.5 !text-[11px] !text-red-500" @click="dialog = { kind: 'trash', items: [it] }"><Trash2 class="h-3 w-3" />删除</button>
        </div>
      </li>
      <li v-if="loading && !items.length" class="flex justify-center py-12 text-ink-400"><LoaderCircle class="h-5 w-5 animate-spin" /></li>
      <li v-else-if="loadError" class="py-12 text-center text-sm text-red-500">{{ loadError }}</li>
      <li v-else-if="!visible.length" class="py-12 text-center text-sm text-ink-400">{{ query ? '没有匹配的文件或文件夹' : '文件夹为空' }}</li>
    </ul>

    <!-- 拖拽上传遮罩 -->
    <div v-if="dragging" class="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-500 bg-brand-50/90 text-brand-600">
      <CloudUpload class="mb-2 h-10 w-10" />
      <p class="font-semibold">松开鼠标上传到「{{ crumbs.at(-1)?.name ?? '我的文件' }}」</p>
    </div>

    <!-- 弹窗 -->
    <NameDialog v-if="dialog?.kind === 'mkdir'" title="新建文件夹" label="新文件夹名称" icon="folder" initial="新建文件夹" :submit="(n) => createItem('mkdir', n)" @close="dialog = null" />
    <NameDialog v-if="dialog?.kind === 'touch'" title="新建文件" label="新文件名称" icon="file" initial="未命名.txt" :submit="(n) => createItem('touch', n)" @close="dialog = null" />
    <NameDialog
      v-if="dialog?.kind === 'rename'"
      title="重命名"
      :label="dialog.item.directory ? '新文件夹名称' : '新文件名称'"
      :initial="dialog.item.name"
      :submit="renameSubmit"
      @close="dialog = null"
    />
    <ShareModal v-if="dialog?.kind === 'share'" :item="dialog.item" @close="dialog = null" />
    <MoveDialog v-if="dialog?.kind === 'move' || dialog?.kind === 'copy'" :item="dialog.item" :mode="dialog.kind" :start="dir" @done="toast(dialog?.kind === 'move' ? '已移动' : '已复制'); load()" @close="dialog = null" />
    <ConfirmDialog
      v-if="dialog?.kind === 'trash'"
      title="移至回收站？"
      :message="dialog.items.length === 1 ? `将「${dialog.items[0].name}」移至回收站，30 天内可在回收站还原。` : `将选中的 ${dialog.items.length} 个项目移至回收站，30 天内可在回收站还原。`"
      confirm-text="删除"
      :busy="trashBusy"
      @confirm="trashSubmit"
      @close="dialog = null"
    />
    <UploadModal v-if="uploadFiles" :directory="dir" :files="uploadFiles" @uploaded="load" @close="uploadFiles = null" />
    <EditorModal v-if="editing" :item="editing" @saved="load" @close="editing = null" />
  </div>
</template>

<style scoped>
.menu-item { @apply flex w-full items-center gap-2 px-3.5 py-2 text-left text-ink-900 hover:bg-slate-50; }
</style>
