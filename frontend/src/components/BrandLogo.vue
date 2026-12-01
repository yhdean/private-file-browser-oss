<script setup lang="ts">
import { Folder } from 'lucide-vue-next'
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <div class="flex items-center gap-2">
    <Folder
      class="text-folder"
      fill="currentColor"
      :stroke-width="1.2"
      :class="{ sm: 'h-6 w-6', md: 'h-7 w-7', lg: 'h-10 w-10' }[size]"
    />
    <span class="font-bold tracking-tight text-ink-900" :class="{ sm: 'text-[15px]', md: 'text-lg', lg: 'text-[26px]' }[size]">私人文件库</span>
  </div>
</template>
