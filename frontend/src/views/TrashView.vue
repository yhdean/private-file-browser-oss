<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { LoaderCircle, RotateCcw, Trash2 } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
import FileIcon from '@/components/FileIcon.vue'
import CheckBox from '@/components/CheckBox.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { api, type BatchResult, type TrashItem } from '@/api'
import { toast } from '@/composables/useToast'
import { formatDate, formatSize } from '@/utils/format'

const items = ref<TrashItem[]>([])
const loading = ref(true)
const selected = ref(new Set<string>())
const confirming = ref(false)
const busy = ref(false)

async function load() {
  loading.value = true
  try {
    items.value = (await api.listTrash()).items
    selected.value = new Set([...selected.value].filter((id) => items.value.some((i) => i.id === id)))
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const allChecked = computed(() => items.value.length > 0 && items.value.every((i) => selected.value.has(i.id)))
const someChecked = computed(() => selected.value.size > 0)
function toggleAll(v: boolean) {
  selected.value = new Set(v ? items.value.map((i) => i.id) : [])
}
function toggle(id: string, v: boolean) {
  const s = new Set(selected.value)
  if (v) s.add(id)
  else s.delete(id)
  selected.value = s
}
const remaining = (it: TrashItem) => (it.expires ? Math.max(0, Math.ceil((it.expires - Date.now() / 1000) / 86400)) : null)

function report(r: BatchResult, verb: string) {
  if (r.done.length) toast(`已${verb} ${r.done.length} 个项目`)
  r.errors.forEach((e) => toast.error(e.error))
}

async function restore() {
  busy.value = true
  try {
    report(await api.restoreTrash([...selected.value]), '还原')
    await load()
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    busy.value = false
  }
}
async function purge() {
  busy.value = true
  try {
    report(await api.purgeTrash([...selected.value]), '永久删除')
    confirming.value = false
    await load()
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex min-h-full flex-col">
    <PageHeader title="回收站" subtitle="已删除的文件将保留 30 天，之后将被永久删除。" />

    <div class="flex-1 px-4 pt-3 lg:px-6">
      <table class="w-full table-fixed border-collapse">
        <colgroup><col class="w-10" /><col /><col class="w-[90px] md:w-[120px]" /><col class="hidden w-[170px] md:table-column" /></colgroup>
        <thead>
          <tr class="border-b border-line">
            <th class="th pl-1"><CheckBox :model-value="allChecked" :indeterminate="someChecked" label="全选" @update:model-value="toggleAll" /></th>
            <th class="th">名称</th>
            <th class="th">大小</th>
            <th class="th hidden md:table-cell">删除时间</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="it in items"
            :key="it.id"
            class="cursor-pointer border-b border-line transition-colors"
            :class="selected.has(it.id) ? 'bg-brand-50' : 'hover:bg-slate-50/70'"
            @click="toggle(it.id, !selected.has(it.id))"
          >
            <td class="td pl-1"><CheckBox :model-value="selected.has(it.id)" :label="`选择 ${it.name}`" @update:model-value="toggle(it.id, $event)" /></td>
            <td class="td">
              <div class="flex min-w-0 items-center gap-3" :title="`原位置：/${it.path}${remaining(it) !== null ? `，${remaining(it)} 天后永久删除` : ''}`">
                <FileIcon :name="it.name" :directory="it.directory" />
                <div class="min-w-0">
                  <div class="truncate font-semibold">{{ it.name }}</div>
                  <div class="truncate text-[11px] text-ink-400 md:hidden">{{ formatDate(it.deleted) }}</div>
                </div>
              </div>
            </td>
            <td class="td tabular-nums">{{ formatSize(it.size) }}</td>
            <td class="td hidden tabular-nums md:table-cell">{{ formatDate(it.deleted) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="loading && !items.length" class="flex justify-center py-16 text-ink-400"><LoaderCircle class="h-5 w-5 animate-spin" /></div>
      <div v-else-if="!items.length" class="flex flex-col items-center py-16 text-ink-400">
        <Trash2 class="mb-2 h-9 w-9" :stroke-width="1.4" />
        <p class="text-sm">回收站为空</p>
      </div>
    </div>

    <!-- 批量操作栏 -->
    <div class="sticky bottom-0 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:px-6">
      <button type="button" class="btn-brand-outline btn-sm" :disabled="!selected.size || busy" @click="restore">
        <RotateCcw class="h-4 w-4" /> 还原
      </button>
      <button type="button" class="btn-danger-outline btn-sm" :disabled="!selected.size || busy" @click="confirming = true">
        <Trash2 class="h-4 w-4" /> 永久删除
      </button>
      <span v-if="selected.size" class="ml-auto text-[13px] text-ink-500">已选择 {{ selected.size }} 项</span>
    </div>

    <ConfirmDialog
      v-if="confirming"
      title="确认彻底删除？"
      :message="`将永久删除选中的 ${selected.size} 个文件，删除后无法恢复。`"
      confirm-text="永久删除"
      :busy="busy"
      @confirm="purge"
      @close="confirming = false"
    />
  </div>
</template>
