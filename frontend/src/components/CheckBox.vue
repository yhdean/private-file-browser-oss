<script setup lang="ts">
import { Check, Minus } from 'lucide-vue-next'
const props = defineProps<{ modelValue: boolean; indeterminate?: boolean; label?: string }>()
const emit = defineEmits<{ 'update:modelValue': [boolean] }>()
</script>

<template>
  <button
    type="button"
    role="checkbox"
    :aria-checked="props.indeterminate ? 'mixed' : props.modelValue"
    :aria-label="props.label ?? '选择'"
    class="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
    :class="props.modelValue || props.indeterminate ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white hover:border-brand-500'"
    @click.stop="emit('update:modelValue', !props.modelValue)"
  >
    <Minus v-if="props.indeterminate && !props.modelValue" class="h-3 w-3" :stroke-width="3" />
    <Check v-else-if="props.modelValue" class="h-3 w-3" :stroke-width="3" />
  </button>
</template>
