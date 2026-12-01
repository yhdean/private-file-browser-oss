<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Menu } from 'lucide-vue-next'
import SidebarNav from '@/components/SidebarNav.vue'
import BrandLogo from '@/components/BrandLogo.vue'
import UserMenu from '@/components/UserMenu.vue'
import { api } from '@/api'
import { state } from '@/store'

const drawer = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => (drawer.value = false))

// 首屏获取一次存储用量（文件页加载时也会刷新）
if (!state.storage.total) api.list('').then((r) => (state.storage = r.storage)).catch(() => {})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col lg:p-4">
    <!-- 移动端顶栏 -->
    <header class="flex h-14 shrink-0 items-center justify-between border-b border-line bg-white px-4 lg:hidden">
      <button type="button" class="-ml-1 rounded-md p-1.5 text-ink-700 hover:bg-slate-100" aria-label="打开菜单" @click="drawer = true">
        <Menu class="h-5 w-5" />
      </button>
      <BrandLogo size="sm" />
      <UserMenu />
    </header>

    <div class="flex min-h-0 flex-1 overflow-hidden bg-white lg:rounded-2xl lg:border lg:border-line lg:shadow-card">
      <aside class="hidden w-[212px] shrink-0 border-r border-line lg:block">
        <SidebarNav />
      </aside>
      <main class="min-w-0 flex-1 overflow-y-auto scrollbar-thin">
        <RouterView />
      </main>
    </div>

    <!-- 移动端抽屉 -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="drawer" class="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" @click="drawer = false" />
      </Transition>
      <Transition name="drawer">
        <aside v-if="drawer" class="fixed inset-y-0 left-0 z-50 w-[248px] bg-white shadow-modal lg:hidden">
          <SidebarNav @navigate="drawer = false" />
        </aside>
      </Transition>
    </Teleport>
  </div>
</template>
