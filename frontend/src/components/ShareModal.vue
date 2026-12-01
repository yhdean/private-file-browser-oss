<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Calendar, Copy, Share2 } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'
import FileIcon from './FileIcon.vue'
import { api, type FileItem, type ShareCreated } from '@/api'
import { copyText } from '@/store'
import { toast } from '@/composables/useToast'
import { formatSize, formatDate } from '@/utils/format'

const props = defineProps<{ item: FileItem }>()
const emit = defineEmits<{ close: [] }>()

const mode = ref<'permanent' | 'custom'>('permanent')
const until = ref('')
const busy = ref(false)
const error = ref('')
const created = ref<ShareCreated | null>(null)
const dateInput = ref<HTMLInputElement>()

const minDate = (() => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})()

watch([mode, until], () => {
  created.value = null
  error.value = ''
})

const sizeText = computed(() => (props.item.directory ? `${props.item.count ?? 0} 项` : formatSize(props.item.size)))

async function generate() {
  if (mode.value === 'custom' && !until.value) {
    error.value = '请选择截止日期'
    return null
  }
  busy.value = true
  error.value = ''
  try {
    created.value = await api.createShare(props.item.path, mode.value, mode.value === 'custom' ? until.value : undefined)
    return created.value
  } catch (e) {
    error.value = (e as Error).message
    return null
  } finally {
    busy.value = false
  }
}

const absolute = (u: string) => new URL(u, window.location.origin).href

async function copy(kind: 'link' | 'download' = 'link') {
  const s = created.value ?? (await generate())
  if (!s) return
  const url = kind === 'download' ? s.download_url : s.url
  if (!url) return
  if (await copyText(absolute(url))) toast(kind === 'download' ? '下载链接已复制' : '分享链接已复制')
  else toast.error('复制失败，请手动复制')
}

function pickDate() {
  mode.value = 'custom'
  const el = dateInput.value as (HTMLInputElement & { showPicker?: () => void }) | undefined
  try { el?.showPicker?.() } catch { el?.focus() }
}
</script>

<template>
  <BaseModal title="分享文件" width="max-w-[420px]" mobile-sheet @close="emit('close')">
    <template #icon><Share2 class="h-5 w-5 text-ink-900" :stroke-width="2" /></template>

    <div class="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <FileIcon :name="item.name" :directory="item.directory" size="lg" />
      <div class="min-w-0">
        <div class="truncate text-[15px] font-semibold">{{ item.name }}</div>
        <div class="text-xs text-ink-500">{{ sizeText }}</div>
      </div>
    </div>

    <fieldset class="mt-5">
      <legend class="mb-2.5 text-[13px] font-semibold text-ink-900">有效期</legend>
      <label class="flex h-8 cursor-pointer items-center gap-2.5 text-sm">
        <input v-model="mode" type="radio" value="permanent" class="peer sr-only" />
        <span class="flex h-4 w-4 items-center justify-center rounded-full border-2" :class="mode === 'permanent' ? 'border-brand-600' : 'border-slate-300'">
          <span v-if="mode === 'permanent'" class="h-2 w-2 rounded-full bg-brand-600" />
        </span>
        永久有效
      </label>
      <div class="flex items-center gap-3">
        <label class="flex h-9 shrink-0 cursor-pointer items-center gap-2.5 text-sm">
          <input v-model="mode" type="radio" value="custom" class="sr-only" />
          <span class="flex h-4 w-4 items-center justify-center rounded-full border-2" :class="mode === 'custom' ? 'border-brand-600' : 'border-slate-300'">
            <span v-if="mode === 'custom'" class="h-2 w-2 rounded-full bg-brand-600" />
          </span>
          自定义期限
        </label>
        <div class="relative ml-auto w-full max-w-[200px]">
          <button
            type="button"
            class="flex h-9 w-full items-center justify-between rounded-lg border px-3 text-[13px] transition"
            :class="mode === 'custom' ? 'border-brand-200 bg-white text-ink-900' : 'border-line bg-slate-50 text-ink-400'"
            @click="pickDate"
          >
            <span>{{ until || '选择截止日期' }}</span>
            <Calendar class="h-4 w-4 text-ink-400" />
          </button>
          <input
            ref="dateInput"
            v-model="until"
            type="date"
            :min="minDate"
            class="pointer-events-none absolute inset-0 opacity-0"
            tabindex="-1"
            aria-label="截止日期"
          />
        </div>
      </div>
    </fieldset>

    <div class="mt-5">
      <div class="mb-2 text-[13px] font-semibold text-ink-900">分享链接</div>
      <div class="flex gap-2.5">
        <div class="relative min-w-0 flex-1">
          <input
            :value="created ? absolute(created.url) : ''"
            readonly
            class="input h-10 pr-10 font-mono text-[12px]"
            :placeholder="busy ? '正在生成…' : '点击「生成链接」创建分享链接'"
            spellcheck="false"
            @focus="($event.target as HTMLInputElement).select()"
          />
          <button
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-500 hover:text-brand-600 disabled:opacity-40"
            :disabled="!created"
            aria-label="复制分享链接"
            @click="copy('link')"
          >
            <Copy class="h-4 w-4" />
          </button>
        </div>
        <button type="button" class="btn-primary h-10 px-4" :disabled="busy" @click="copy('link')">
          {{ created ? '复制链接' : busy ? '生成中…' : '生成链接' }}
        </button>
      </div>
      <p v-if="error" class="mt-2 text-[13px] text-red-500">{{ error }}</p>
      <div v-if="created" class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
        <span>有效期：{{ created.expires === -1 ? '永久有效' : `至 ${formatDate(created.expires)}` }}</span>
        <button v-if="created.download_url" type="button" class="link-action !text-xs" @click="copy('download')">复制直接下载链接</button>
        <span v-if="item.directory">文件夹分享支持浏览和逐个下载文件</span>
      </div>
    </div>
  </BaseModal>
</template>
