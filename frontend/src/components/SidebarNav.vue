<script setup lang="ts">
import { computed } from 'vue'
import { Folder, Settings, Share2, Trash2 } from 'lucide-vue-next'
import BrandLogo from './BrandLogo.vue'
import { state } from '@/store'
import { formatCapacity } from '@/utils/format'

const emit = defineEmits<{ navigate: [] }>()
const items = [
  { to: '/', name: 'files', label: '我的文件', icon: Folder },
  { to: '/shares', name: 'shares', label: '分享管理', icon: Share2 },
  { to: '/trash', name: 'trash', label: '回收站', icon: Trash2 },
  { to: '/settings', name: 'settings', label: '预览设置', icon: Settings },
]
const percent = computed(() => (state.storage.total ? Math.min(100, (state.storage.used / state.storage.total) * 100) : 0))
</script>

<template>
  <nav class="flex h-full flex-col px-3 pb-6 pt-5" aria-label="主导航">
    <BrandLogo class="mb-7 px-3" />
    <ul class="space-y-1.5">
      <li v-for="it in items" :key="it.name">
        <RouterLink
          :to="it.to"
          class="flex h-11 items-center gap-3 rounded-lg px-4 text-[15px] transition-colors"
          :class="$route.name === it.name ? 'bg-brand-50 font-semibold text-brand-600' : 'text-ink-900 hover:bg-slate-50'"
          @click="emit('navigate')"
        >
          <component :is="it.icon" class="h-[18px] w-[18px]" :stroke-width="1.8" />
          {{ it.label }}
        </RouterLink>
      </li>
    </ul>
    <div class="mt-auto px-3">
      <div class="mb-2 text-xs text-ink-500">
        已用 {{ formatCapacity(state.storage.used) }} / {{ formatCapacity(state.storage.total) }}
      </div>
      <div class="h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div class="h-full rounded-full bg-brand-600 transition-all" :style="{ width: `${Math.max(percent, 2)}%` }" />
      </div>
    </div>
  </nav>
</template>
