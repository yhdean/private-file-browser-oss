<script setup lang="ts">
const props = defineProps<{ modelValue: boolean; label?: string }>()
const emit = defineEmits<{ 'update:modelValue': [boolean] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="props.modelValue"
    :aria-label="props.label"
    class="relative inline-flex h-6 w-[42px] shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
    :class="props.modelValue ? 'bg-brand-600' : 'bg-slate-300'"
    @click="emit('update:modelValue', !props.modelValue)"
  >
    <span
      class="inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform"
      :class="props.modelValue ? 'translate-x-[21px]' : 'translate-x-[3px]'"
    />
  </button>
</template>
