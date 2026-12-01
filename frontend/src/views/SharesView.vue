<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ExternalLink, Link2, LoaderCircle, Share2 } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
import FileIcon from '@/components/FileIcon.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { api, type ShareItem } from '@/api'
import { copyText } from '@/store'
import { toast } from '@/composables/useToast'
import { expiryLabel, formatDate, type ExpiryTone } from '@/utils/format'

const items = ref<ShareItem[]>([])
const now = ref(Date.now() / 1000)
const loading = ref(true)
const tab = ref<'all' | 'permanent' | 'limited'>('all')
const revoking = ref<ShareItem | null>(null)
const busy = ref(false)

async function load() {
  loading.value = true
  try {
    const r = await api.listShares()
    items.value = r.items
    now.value = r.now
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const counts = computed(() => ({
  all: items.value.length,
  permanent: items.value.filter((s) => s.expires === -1).length,
  limited: items.value.filter((s) => s.expires !== -1).length,
}))
const visible = computed(() =>
  items.value.filter((s) => tab.value === 'all' || (tab.value === 'permanent') === (s.expires === -1)),
)
const tabs = [
  { key: 'all', label: '全部' },
  { key: 'permanent', label: '永久有效' },
  { key: 'limited', label: '限时有效' },
] as const

const toneCls: Record<ExpiryTone, string> = {
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  orange: 'bg-orange-50 text-orange-500',
  gray: 'bg-slate-100 text-ink-500',
}

async function copy(s: ShareItem) {
  const url = new URL(s.url, window.location.origin).href
  if (await copyText(url)) toast('分享链接已复制')
  else toast.error('复制失败，请手动复制：' + url)
}

async function revoke() {
  if (!revoking.value) return
  busy.value = true
  try {
    await api.revokeShare(revoking.value.id)
    toast('已撤销分享')
    revoking.value = null
    load()
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader title="分享管理" />

    <div class="mt-4 flex gap-6 border-b border-line px-4 lg:px-6" role="tablist">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        role="tab"
        :aria-selected="tab === t.key"
        class="-mb-px border-b-2 px-3 pb-2.5 text-[13px] transition"
        :class="tab === t.key ? 'border-brand-600 font-semibold text-brand-600' : 'border-transparent text-ink-700 hover:text-ink-900'"
        @click="tab = t.key"
      >
        {{ t.label }} ({{ counts[t.key] }})
      </button>
    </div>

    <!-- 桌面端 -->
    <div class="hidden px-6 pb-6 md:block">
      <table class="w-full table-fixed border-collapse">
        <colgroup><col /><col class="w-[90px]" /><col class="w-[160px]" /><col class="w-[170px]" /><col class="w-[120px]" /></colgroup>
        <thead>
          <tr class="border-b border-line">
            <th class="th">分享内容</th>
            <th class="th">链接</th>
            <th class="th">有效期</th>
            <th class="th">创建时间</th>
            <th class="th"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in visible" :key="s.id" class="border-b border-line hover:bg-slate-50/70">
            <td class="td">
              <div class="flex min-w-0 items-center gap-3" :title="s.path">
                <FileIcon :name="s.name" :directory="s.directory" />
                <span class="truncate font-semibold">{{ s.name }}</span>
                <span v-if="s.path.includes('/')" class="hidden truncate text-xs text-ink-400 xl:inline">/{{ s.path }}</span>
              </div>
            </td>
            <td class="td">
              <div class="flex items-center gap-1">
                <button type="button" class="rounded p-1 text-brand-600 hover:bg-brand-50" title="复制分享链接" aria-label="复制分享链接" @click="copy(s)">
                  <Link2 class="h-4 w-4 -rotate-45" :stroke-width="2.2" />
                </button>
                <a v-if="!api.mock" :href="s.url" target="_blank" rel="noopener noreferrer" class="rounded p-1 text-ink-400 hover:bg-slate-100 hover:text-ink-900" aria-label="打开分享链接">
                  <ExternalLink class="h-3.5 w-3.5" />
                </a>
              </div>
            </td>
            <td class="td">
              <span class="rounded-md px-2 py-1 text-xs font-medium" :class="toneCls[expiryLabel(s.expires, now).tone]">{{ expiryLabel(s.expires, now).text }}</span>
            </td>
            <td class="td tabular-nums">{{ formatDate(s.created) }}</td>
            <td class="td text-right">
              <button type="button" class="btn-danger-outline h-7 px-2.5 text-xs" @click="revoking = s">撤销分享</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 移动端 -->
    <ul class="px-4 pb-6 md:hidden">
      <li v-for="s in visible" :key="s.id" class="flex items-center gap-3 border-b border-line py-3">
        <FileIcon :name="s.name" :directory="s.directory" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-[13px] font-semibold">{{ s.name }}</div>
          <div class="mt-1 flex items-center gap-2 text-[11px] text-ink-500">
            <span class="rounded px-1.5 py-0.5 font-medium" :class="toneCls[expiryLabel(s.expires, now).tone]">{{ expiryLabel(s.expires, now).text }}</span>
            {{ formatDate(s.created) }}
          </div>
        </div>
        <button type="button" class="rounded p-1.5 text-brand-600 hover:bg-brand-50" aria-label="复制分享链接" @click="copy(s)"><Link2 class="h-4 w-4 -rotate-45" /></button>
        <button type="button" class="btn-danger-outline h-7 px-2 text-[11px]" @click="revoking = s">撤销</button>
      </li>
    </ul>

    <div v-if="loading && !items.length" class="flex justify-center py-16 text-ink-400"><LoaderCircle class="h-5 w-5 animate-spin" /></div>
    <div v-else-if="!visible.length" class="flex flex-col items-center py-16 text-ink-400">
      <Share2 class="mb-2 h-9 w-9" :stroke-width="1.4" />
      <p class="text-sm">暂无分享，可在「我的文件」中点击「分享」创建</p>
    </div>

    <ConfirmDialog
      v-if="revoking"
      title="撤销分享？"
      :message="`撤销后「${revoking.name}」的分享链接将立即失效，持有链接的人无法再访问。`"
      confirm-text="撤销分享"
      :busy="busy"
      @confirm="revoke"
      @close="revoking = null"
    />
  </div>
</template>
