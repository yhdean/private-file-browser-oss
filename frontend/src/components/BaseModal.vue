<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{ title?: string; width?: string; closable?: boolean; bodyClass?: string; mobileSheet?: boolean }>(),
  { width: 'max-w-[440px]', closable: true, bodyClass: 'px-6 pb-6', mobileSheet: false },
)
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.closable) emit('close')
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-slate-900/30 backdrop-blur-[1px]" :class="mobileSheet ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'" @mousedown.self="closable && emit('close')">
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="relative w-full overflow-hidden bg-white shadow-modal"
        :class="[width, mobileSheet ? 'rounded-t-2xl sm:rounded-2xl' : 'rounded-2xl']"
      >
        <header v-if="title || $slots.header" class="flex items-center gap-2.5 px-6 pb-4 pt-5">
          <slot name="icon" />
          <slot name="header">
            <h2 class="text-[17px] font-bold text-ink-900">{{ title }}</h2>
          </slot>
          <div class="ml-auto flex items-center gap-2">
            <slot name="actions" />
            <button v-if="closable" type="button" class="rounded-md p-1 text-ink-500 hover:bg-slate-100 hover:text-ink-900" aria-label="关闭" @click="emit('close')">
              <X class="h-5 w-5" />
            </button>
          </div>
        </header>
        <div :class="bodyClass"><slot /></div>
      </div>
    </div>
  </Teleport>
</template>
