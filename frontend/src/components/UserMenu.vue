<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { LogOut, User } from 'lucide-vue-next'
import { api } from '@/api'
import { state } from '@/store'
import { toast } from '@/composables/useToast'

const open = ref(false)
const root = ref<HTMLElement>()
const router = useRouter()

function onDoc(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('mousedown', onDoc))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDoc))

async function logout() {
  try {
    await api.logout()
  } catch (e) {
    toast.error((e as Error).message)
  }
  state.session = null
  router.replace({ name: 'login' })
}
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-ink-700 transition hover:bg-slate-200"
      aria-label="账号菜单"
      :aria-expanded="open"
      @click="open = !open"
    >
      <User class="h-5 w-5" fill="currentColor" :stroke-width="1.5" />
    </button>
    <Transition name="pop">
      <div v-if="open" class="absolute right-0 top-11 z-40 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-modal">
        <div class="border-b border-line px-4 py-2.5">
          <div class="text-xs text-ink-500">当前账号</div>
          <div class="truncate text-sm font-semibold">{{ state.session?.user ?? '—' }}</div>
        </div>
        <button type="button" class="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50" @click="logout">
          <LogOut class="h-4 w-4" /> 退出登录
        </button>
      </div>
    </Transition>
  </div>
</template>
