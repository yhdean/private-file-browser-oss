<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, LoaderCircle, Plus, Settings, X } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import CodeEditor from '@/components/CodeEditor.vue'
import { api, type PreviewSettings } from '@/api'
import { loadSettings, state } from '@/store'
import { toast } from '@/composables/useToast'

const form = reactive<PreviewSettings>({ extensions: [], max_mb: 5, theme: 'dark', mode: 'auto', font_size: 14, highlight: true, line_numbers: true })
const ready = ref(false)
const saving = ref(false)
const newExt = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(async () => {
  try {
    Object.assign(form, JSON.parse(JSON.stringify(await loadSettings(true))))
    ready.value = true
  } catch (e) {
    toast.error((e as Error).message)
  }
})

// 自动保存（防抖）
watch(
  form,
  () => {
    if (!ready.value) return
    clearTimeout(timer)
    timer = setTimeout(save, 500)
  },
  { deep: true },
)

async function save() {
  saving.value = true
  try {
    const r = await api.saveSettings({ ...form, extensions: [...form.extensions] })
    state.settings = r.settings
    toast('设置已保存')
  } catch (e) {
    toast.error((e as Error).message)
  } finally {
    saving.value = false
  }
}

function step(d: number) {
  form.font_size = Math.max(12, Math.min(22, form.font_size + d))
}
function toggleExt(x: string) {
  const i = form.extensions.indexOf(x)
  if (i >= 0) form.extensions.splice(i, 1)
  else form.extensions.push(x)
}
function addExt() {
  const parts = newExt.value.split(/[,\s]+/).map((s) => s.trim().toLowerCase().replace(/^\./, '')).filter(Boolean)
  const bad = parts.find((p) => !/^[a-z0-9_+-]{1,32}$/.test(p))
  if (bad) { toast.error(`无效扩展名：${bad}`); return }
  for (const p of parts) {
    if (!form.extensions.includes(p)) form.extensions.push(p)
    if (!state.supported.includes(p)) state.supported.push(p)
  }
  newExt.value = ''
}

const sample = `<!DOCTYPE html>\n<html lang="zh-CN">\n<body>\n  <h1>私人文件库</h1>\n</body>\n</html>`
</script>

<template>
  <div>
    <PageHeader title="预览设置" subtitle="控制文件的在线预览方式与代码编辑器外观，修改后自动保存。">
      <span v-if="saving" class="flex items-center gap-1.5 text-xs text-ink-500"><LoaderCircle class="h-3.5 w-3.5 animate-spin" /> 保存中</span>
    </PageHeader>

    <div v-if="!ready" class="flex justify-center py-16 text-ink-400"><LoaderCircle class="h-5 w-5 animate-spin" /></div>
    <div v-else class="grid gap-5 px-4 pb-8 pt-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:px-6">
      <!-- 设置面板（对应设计稿） -->
      <section class="self-start rounded-2xl border border-line bg-white p-5 shadow-card">
        <h2 class="mb-5 flex items-center gap-2 text-[17px] font-bold"><Settings class="h-5 w-5" /> 预览设置</h2>

        <label class="mb-2 block text-[13px] font-semibold" for="mode">默认预览方式</label>
        <div class="relative mb-5">
          <select id="mode" v-model="form.mode" class="input appearance-none pr-9">
            <option value="auto">自动识别</option>
            <option value="download">直接下载</option>
          </select>
          <ChevronDown class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        </div>

        <div class="mb-4 flex items-center justify-between">
          <span class="text-[13px] font-semibold">代码高亮</span>
          <ToggleSwitch v-model="form.highlight" label="代码高亮" />
        </div>
        <div class="mb-5 flex items-center justify-between">
          <span class="text-[13px] font-semibold">显示行号</span>
          <ToggleSwitch v-model="form.line_numbers" label="显示行号" />
        </div>

        <label class="mb-2 block text-[13px] font-semibold" for="theme">编辑器主题</label>
        <div class="relative mb-5">
          <select id="theme" v-model="form.theme" class="input appearance-none pr-9">
            <option value="dark">深色（夜间）</option>
            <option value="light">浅色（日间）</option>
          </select>
          <ChevronDown class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[13px] font-semibold">字体大小</span>
          <div class="flex h-9 items-center rounded-lg border border-line pl-3">
            <span class="w-12 text-sm tabular-nums">{{ form.font_size }} px</span>
            <div class="flex flex-col border-l border-line">
              <button type="button" class="px-1.5 text-ink-500 hover:text-ink-900 disabled:opacity-30" aria-label="增大字号" :disabled="form.font_size >= 22" @click="step(1)"><ChevronUp class="h-3.5 w-3.5" /></button>
              <button type="button" class="px-1.5 text-ink-500 hover:text-ink-900 disabled:opacity-30" aria-label="减小字号" :disabled="form.font_size <= 12" @click="step(-1)"><ChevronDown class="h-3.5 w-3.5" /></button>
            </div>
          </div>
        </div>
      </section>

      <div class="space-y-5">
        <!-- 实时效果 -->
        <section class="overflow-hidden rounded-2xl border border-line shadow-card">
          <div class="border-b border-line bg-white px-5 py-3 text-[13px] font-semibold">编辑器效果预览</div>
          <div class="h-44">
            <CodeEditor :model-value="sample" ext="html" readonly :theme="form.theme" :font-size="form.font_size" :line-numbers="form.line_numbers" :highlight="form.highlight" />
          </div>
        </section>

        <!-- 原项目的扩展名与大小限制设置 -->
        <section class="rounded-2xl border border-line bg-white p-5 shadow-card">
          <h3 class="text-[15px] font-bold">可在线预览的文件类型</h3>
          <p class="mt-1 text-xs text-ink-500">勾选的扩展名将以文本方式在线预览；HTML 文件始终在沙箱中预览。</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button
              v-for="x in state.supported"
              :key="x"
              type="button"
              class="rounded-md border px-2.5 py-1 font-mono text-xs transition"
              :class="form.extensions.includes(x) ? 'border-brand-200 bg-brand-50 text-brand-600' : 'border-line text-ink-500 hover:border-slate-300'"
              :aria-pressed="form.extensions.includes(x)"
              @click="toggleExt(x)"
            >
              .{{ x }}
            </button>
          </div>
          <form class="mt-4 flex gap-2" @submit.prevent="addExt">
            <input v-model="newExt" class="input h-9 max-w-[240px] font-mono text-xs" placeholder="添加扩展名，如 vue, kt" />
            <button type="submit" class="btn-outline btn-sm"><Plus class="h-4 w-4" /> 添加</button>
          </form>
          <div class="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
            已启用 {{ form.extensions.length }} 种
            <button v-if="form.extensions.length" type="button" class="link-action !text-xs" @click="form.extensions.splice(0)"><X class="h-3 w-3" /> 全部取消</button>
          </div>

          <h3 class="mt-6 text-[15px] font-bold">预览大小上限</h3>
          <p class="mt-1 text-xs text-ink-500">超过此大小的文件不会在线预览（1–50 MB）。</p>
          <div class="mt-3 flex items-center gap-3">
            <input v-model.number="form.max_mb" type="range" min="1" max="50" class="w-full max-w-[280px] accent-brand-600" aria-label="预览大小上限" />
            <span class="w-14 text-sm font-semibold tabular-nums">{{ form.max_mb }} MB</span>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
