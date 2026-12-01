<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ChevronDown, CircleCheck, CircleX, FileText, Upload } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'
import { api, ApiError } from '@/api'
import { formatDuration, formatSize, HTTP_STATUS_TEXT } from '@/utils/format'

const props = defineProps<{ directory: string; files: File[] }>()
const emit = defineEmits<{ close: []; uploaded: [] }>()

type Status = 'waiting' | 'uploading' | 'done' | 'error' | 'canceled'
interface Task { file: File; loaded: number; total: number; elapsed: number; status: Status; http?: number; error?: string }

const tasks = reactive<Task[]>(props.files.map((file) => ({ file, loaded: 0, total: file.size, elapsed: 0, status: 'waiting' })))
const selected = ref(0)
const diagOpen = ref(true)
const controller = new AbortController()
const running = ref(false)

const current = computed(() => tasks[selected.value])
const pct = (t: Task) => (t.total ? Math.min(100, Math.round((t.loaded / t.total) * 100)) : t.status === 'done' ? 100 : 0)
const finished = computed(() => tasks.every((t) => t.status !== 'waiting' && t.status !== 'uploading'))
const okCount = computed(() => tasks.filter((t) => t.status === 'done').length)

const rate = (t: Task) => (t.elapsed > 0 ? t.loaded / (t.elapsed / 1000) : 0)
const rateText = (t: Task) => `${(rate(t) / 1024 / 1024).toFixed(2)} MB/s`

const statusBadge = computed(() => {
  const t = current.value
  if (!t) return { text: '—', cls: 'bg-slate-100 text-ink-500' }
  if (t.status === 'waiting') return { text: '等待中', cls: 'bg-slate-100 text-ink-500' }
  if (t.status === 'uploading') return { text: '传输中…', cls: 'bg-brand-50 text-brand-600' }
  if (t.status === 'canceled') return { text: '已取消', cls: 'bg-slate-100 text-ink-500' }
  const code = t.http ?? 0
  const text = `${code || ''} ${HTTP_STATUS_TEXT[code] ?? ''}`.trim()
  return { text, cls: t.status === 'done' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600' }
})

async function run() {
  running.value = true
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i]
    if (controller.signal.aborted) { t.status = 'canceled'; continue }
    selected.value = i
    t.status = 'uploading'
    try {
      const r = await api.upload(props.directory, t.file, (p) => {
        t.loaded = p.loaded
        t.total = p.total || t.total
        t.elapsed = p.elapsed
      }, controller.signal)
      t.http = r.status
      t.status = 'done'
      emit('uploaded')
    } catch (e) {
      const err = e as ApiError
      if (controller.signal.aborted) t.status = 'canceled'
      else {
        t.status = 'error'
        t.http = err.status
        t.error = err.message
      }
    }
  }
  running.value = false
}

function cancel() {
  if (running.value) controller.abort()
  else emit('close')
}

onMounted(run)
</script>

<template>
  <BaseModal title="文件上传" width="max-w-[440px]" :closable="!running" mobile-sheet @close="emit('close')">
    <template #icon><Upload class="h-5 w-5 text-ink-900" :stroke-width="2" /></template>

    <!-- 多文件列表 -->
    <ul v-if="tasks.length > 1" class="mb-3 max-h-40 space-y-1 overflow-y-auto scrollbar-thin">
      <li v-for="(t, i) in tasks" :key="i">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition"
          :class="i === selected ? 'bg-brand-50' : 'hover:bg-slate-50'"
          @click="selected = i"
        >
          <CircleCheck v-if="t.status === 'done'" class="h-4 w-4 shrink-0 text-emerald-500" />
          <CircleX v-else-if="t.status === 'error'" class="h-4 w-4 shrink-0 text-red-500" />
          <span v-else class="h-4 w-4 shrink-0 rounded-full border-2" :class="t.status === 'uploading' ? 'border-brand-500 border-t-transparent animate-spin' : 'border-slate-300'" />
          <span class="min-w-0 flex-1 truncate">{{ t.file.name }}</span>
          <span class="shrink-0 tabular-nums text-ink-500">{{ t.status === 'error' ? '失败' : t.status === 'canceled' ? '已取消' : `${pct(t)}%` }}</span>
        </button>
      </li>
    </ul>

    <div v-if="current">
      <div class="flex items-center gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <FileText class="h-6 w-6" :stroke-width="1.6" />
        </span>
        <div class="min-w-0 flex-1">
          <div class="truncate text-[15px] font-semibold text-ink-900">{{ current.file.name }}</div>
          <div class="mt-0.5 text-[13px] tabular-nums text-ink-500">{{ formatSize(current.loaded) }} / {{ formatSize(current.total) }}</div>
        </div>
        <div
          class="shrink-0 text-[22px] font-bold tabular-nums"
          :class="current.status === 'error' ? 'text-red-500' : current.status === 'done' ? 'text-emerald-500' : 'text-brand-600'"
        >
          {{ current.status === 'error' ? '失败' : `${pct(current)}%` }}
        </div>
      </div>
      <div class="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          class="h-full rounded-full transition-[width] duration-200"
          :class="current.status === 'error' ? 'bg-red-500' : current.status === 'done' ? 'bg-emerald-500' : 'bg-brand-600'"
          :style="{ width: `${pct(current)}%` }"
        />
      </div>
      <p v-if="current.error" class="mt-2 text-[13px] text-red-500">{{ current.error }}</p>

      <!-- 传输诊断 -->
      <section class="mt-5 rounded-xl border border-line">
        <button type="button" class="flex w-full items-center gap-2 px-4 py-3 text-[15px] font-semibold text-ink-900" :aria-expanded="diagOpen" @click="diagOpen = !diagOpen">
          <ChevronDown class="h-4 w-4 text-brand-600 transition-transform" :class="diagOpen ? '' : '-rotate-90'" :stroke-width="2.5" />
          传输诊断
        </button>
        <dl v-show="diagOpen" class="mx-3 mb-3 space-y-3 rounded-lg bg-slate-50 px-4 py-3.5 text-sm">
          <div class="flex items-center">
            <dt class="w-24 shrink-0 text-ink-700">HTTP 状态：</dt>
            <dd><span class="rounded-md px-2 py-0.5 text-[13px] font-medium" :class="statusBadge.cls">{{ statusBadge.text }}</span></dd>
          </div>
          <div class="flex items-center">
            <dt class="w-24 shrink-0 text-ink-700">已用时间：</dt>
            <dd class="tabular-nums">{{ formatDuration(current.elapsed) }}（{{ (current.elapsed / 1000).toFixed(1) }} 秒）</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-24 shrink-0 text-ink-700">传输速率：</dt>
            <dd class="tabular-nums">{{ rateText(current) }}（平均）</dd>
          </div>
        </dl>
      </section>
    </div>

    <div class="mt-5 flex items-center justify-between gap-3">
      <span class="text-[13px] text-ink-500">
        <template v-if="finished">已完成 {{ okCount }} / {{ tasks.length }} 个文件</template>
        <template v-else>正在上传 {{ selected + 1 }} / {{ tasks.length }}</template>
      </span>
      <button v-if="finished" type="button" class="btn-primary btn-sm min-w-[80px]" @click="emit('close')">完成</button>
      <button v-else type="button" class="btn-outline btn-sm min-w-[80px]" @click="cancel">取消上传</button>
    </div>
  </BaseModal>
</template>
