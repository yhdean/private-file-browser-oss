<script setup lang="ts">
import UserMenu from './UserMenu.vue'
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <div class="flex items-center gap-4 px-4 pt-4 lg:px-6 lg:pt-6">
    <div class="min-w-0">
      <h1 class="text-lg font-bold text-ink-900 lg:text-xl">{{ title }}</h1>
      <p v-if="subtitle" class="mt-1 text-[13px] text-ink-500">{{ subtitle }}</p>
    </div>
    <div class="ml-auto flex items-center gap-3">
      <slot />
      <div class="hidden lg:block"><UserMenu /></div>
    </div>
  </div>
</template>
