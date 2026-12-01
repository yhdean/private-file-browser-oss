<script setup lang="ts">
import { computed, ref } from 'vue'
import { highlight } from '@/utils/highlight'

const props = withDefaults(
  defineProps<{
    modelValue: string
    ext: string
    readonly?: boolean
    theme?: 'dark' | 'light'
    fontSize?: number
    lineNumbers?: boolean
    highlight?: boolean
  }>(),
  { theme: 'dark', fontSize: 14, lineNumbers: true, highlight: true },
)
const emit = defineEmits<{ 'update:modelValue': [string]; save: [] }>()

const ta = ref<HTMLTextAreaElement>()
const pre = ref<HTMLElement>()
const gutter = ref<HTMLElement>()

const lines = computed(() => props.modelValue.split('\n').length)
const html = computed(() => (props.highlight ? highlight(props.modelValue, props.ext) : props.modelValue.replace(/&/g, '&amp;').replace(/</g, '&lt;')) + '\n')
const metrics = computed(() => ({ fontSize: `${props.fontSize}px`, lineHeight: `${Math.round(props.fontSize * 1.65)}px` }))

function sync() {
  if (!ta.value) return
  if (pre.value) { pre.value.scrollTop = ta.value.scrollTop; pre.value.scrollLeft = ta.value.scrollLeft }
  if (gutter.value) gutter.value.scrollTop = ta.value.scrollTop
}

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    emit('save')
    return
  }
  if (e.key === 'Tab' && !props.readonly) {
    e.preventDefault()
    const el = e.target as HTMLTextAreaElement
    el.setRangeText('  ', el.selectionStart, el.selectionEnd, 'end')
    emit('update:modelValue', el.value)
  }
}

function scrollToLine(line: number) {
  if (!ta.value) return
  const lh = Math.round(props.fontSize * 1.65)
  ta.value.scrollTop = Math.max(0, (line - 3) * lh)
  sync()
}
defineExpose({ scrollToLine })
</script>

<template>
  <div class="flex h-full min-h-0 overflow-hidden font-mono" :class="theme === 'dark' ? 'code-dark' : 'code-light'" style="background: var(--c-bg); color: var(--c-fg)">
    <div
      v-if="lineNumbers"
      ref="gutter"
      class="shrink-0 select-none overflow-hidden py-3 pl-3 pr-3 text-right tabular-nums"
      :style="{ ...metrics, color: 'var(--c-gutter)', background: 'var(--c-gutter-bg)' }"
      aria-hidden="true"
    >
      <div v-for="n in lines" :key="n">{{ n }}</div>
      <div class="h-6" />
    </div>
    <div class="relative min-w-0 flex-1">
      <pre
        ref="pre"
        class="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre px-4 py-3"
        :style="metrics"
        aria-hidden="true"
        v-html="html"
      />
      <textarea
        ref="ta"
        :value="modelValue"
        :readonly="readonly"
        class="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent px-4 py-3 text-transparent outline-none scrollbar-thin"
        :style="{ ...metrics, caretColor: 'var(--c-fg)', tabSize: 2 }"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        wrap="off"
        aria-label="代码编辑器"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
        @scroll="sync"
        @keydown="onKey"
      />
    </div>
  </div>
</template>

<style scoped>
textarea::selection { background: rgba(56, 139, 253, 0.4); color: transparent; }
</style>
