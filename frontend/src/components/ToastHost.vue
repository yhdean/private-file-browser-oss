<script setup lang="ts">
import { CheckCircle2, CircleAlert, Info } from 'lucide-vue-next'
import { toasts } from '@/composables/useToast'
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4">
    <TransitionGroup name="pop">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="pointer-events-auto flex max-w-md items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm shadow-modal"
        :class="t.type === 'error' ? 'border-red-200 text-red-600' : t.type === 'info' ? 'border-brand-100 text-ink-900' : 'border-emerald-200 text-ink-900'"
        role="status"
      >
        <CheckCircle2 v-if="t.type === 'success'" class="h-4 w-4 shrink-0 text-emerald-500" />
        <CircleAlert v-else-if="t.type === 'error'" class="h-4 w-4 shrink-0" />
        <Info v-else class="h-4 w-4 shrink-0 text-brand-600" />
        <span>{{ t.text }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>
