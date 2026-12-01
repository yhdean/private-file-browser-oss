<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'

withDefaults(defineProps<{ title: string; message: string; confirmText?: string; danger?: boolean; busy?: boolean }>(), {
  confirmText: '确定',
  danger: true,
})
const emit = defineEmits<{ close: []; confirm: [] }>()
</script>

<template>
  <BaseModal :title="title" width="max-w-[400px]" @close="emit('close')">
    <template #icon>
      <TriangleAlert class="h-6 w-6 shrink-0" :class="danger ? 'fill-red-500 text-white' : 'fill-amber-400 text-white'" :stroke-width="2" />
    </template>
    <p class="text-sm leading-6 text-ink-700">{{ message }}</p>
    <div class="mt-6 flex justify-end gap-3">
      <button type="button" class="btn-outline min-w-[84px]" @click="emit('close')">取消</button>
      <button type="button" :class="danger ? 'btn-danger' : 'btn-primary'" class="min-w-[100px]" :disabled="busy" @click="emit('confirm')">
        {{ busy ? '处理中…' : confirmText }}
      </button>
    </div>
  </BaseModal>
</template>
