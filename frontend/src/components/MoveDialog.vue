<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ChevronRight, FolderInput, House, LoaderCircle } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'
import FileIcon from './FileIcon.vue'
import { api, type Crumb, type FileItem } from '@/api'

const props = defineProps<{ item: FileItem; mode: 'move' | 'copy'; start: string }>()
const emit = defineEmits<{ close: []; done: [] }>()

const dir = ref(props.start)
const crumbs = ref<Crumb[]>([])
const folders = ref<FileItem[]>([])
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const name = ref(props.item.name)
const parent = props.item.path.includes('/') ? props.item.path.slice(0, props.item.path.lastIndexOf('/')) : ''
const unchanged = computed(() => dir.value === parent && name.value.trim() === props.item.name)

async function open(path: string) {
  loading.value = true
  error.value = ''
  try {
    const r = await api.list(path)
    dir.value = r.path
    crumbs.value = r.crumbs
    folders.value = r.items.filter((i) => i.directory && i.path !== props.item.path)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    loading.value = false
  }
}
onMounted(() => open(props.start))

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await (props.mode === 'move' ? api.move : api.copy)(props.item.path, dir.value, name.value.trim())
    emit('done')
    emit('close')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseModal :title="mode === 'move' ? '移动到' : '复制到'" width="max-w-[440px]" mobile-sheet @close="emit('close')">
    <template #icon><FolderInput class="h-5 w-5" /></template>
    <nav class="flex flex-wrap items-center gap-1 text-[13px]">
      <button type="button" class="flex items-center gap-1 rounded px-1 text-brand-600 hover:bg-brand-50" @click="open('')"><House class="h-3.5 w-3.5" /> 我的文件</button>
      <template v-for="c in crumbs" :key="c.path">
        <ChevronRight class="h-3.5 w-3.5 text-ink-400" />
        <button type="button" class="rounded px-1 text-brand-600 hover:bg-brand-50" @click="open(c.path)">{{ c.name }}</button>
      </template>
    </nav>
    <div class="mt-3 h-56 overflow-y-auto rounded-xl border border-line scrollbar-thin">
      <div v-if="loading" class="flex h-full items-center justify-center text-ink-400"><LoaderCircle class="h-5 w-5 animate-spin" /></div>
      <ul v-else>
        <li v-for="f in folders" :key="f.path">
          <button type="button" class="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left text-sm last:border-0 hover:bg-slate-50" @click="open(f.path)">
            <FileIcon :name="f.name" directory size="sm" />
            <span class="flex-1 truncate">{{ f.name }}</span>
            <ChevronRight class="h-4 w-4 text-ink-400" />
          </button>
        </li>
        <li v-if="!folders.length" class="py-16 text-center text-[13px] text-ink-400">此目录下没有子文件夹</li>
      </ul>
    </div>
    <label class="mt-4 block text-[13px] font-semibold" for="move-name">名称</label>
    <input id="move-name" v-model="name" class="input mt-1.5" spellcheck="false" />
    <p v-if="error" class="mt-2 text-[13px] text-red-500">{{ error }}</p>
    <div class="mt-5 flex justify-end gap-3">
      <button type="button" class="btn-outline btn-sm" @click="emit('close')">取消</button>
      <button type="button" class="btn-primary btn-sm" :disabled="busy || unchanged || !name.trim()" @click="submit">{{ mode === 'move' ? '移动到此处' : '复制到此处' }}</button>
    </div>
  </BaseModal>
</template>
