<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, Folder, Lock, User } from 'lucide-vue-next'
import { api } from '@/api'
import { state } from '@/store'

const username = ref('')
const password = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')
const router = useRouter()
const route = useRoute()

async function submit() {
  if (!username.value || !password.value) {
    error.value = '请输入用户名和密码'
    return
  }
  busy.value = true
  error.value = ''
  try {
    state.session = await api.login(username.value, password.value)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'
    router.replace(redirect)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#e7eefc] via-[#eef3fd] to-[#dfe8fb] px-4 py-10">
    <div class="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
    <div class="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-brand-100/70 blur-3xl" />

    <div class="relative w-full max-w-[380px] rounded-2xl bg-white px-7 pb-8 pt-9 shadow-modal">
      <div class="flex flex-col items-center">
        <div class="flex items-center gap-3">
          <Folder class="h-11 w-11 text-folder" fill="currentColor" :stroke-width="1.2" />
          <span class="text-[28px] font-bold tracking-tight text-ink-900">私人文件库</span>
        </div>
        <p class="mt-2 text-[13px] text-ink-500">安全、私密的个人文件管理</p>
      </div>

      <form class="mt-7 space-y-4" autocomplete="on" @submit.prevent="submit">
        <div>
          <label for="username" class="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-900">
            <User class="h-3.5 w-3.5" :stroke-width="2" /> 用户名
          </label>
          <input id="username" v-model="username" class="input" autocomplete="username" placeholder="请输入用户名" autofocus />
        </div>
        <div>
          <label for="password" class="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-900">
            <Lock class="h-3.5 w-3.5" :stroke-width="2" /> 密码
          </label>
          <div class="relative">
            <input
              id="password"
              v-model="password"
              class="input pr-10"
              :type="show ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="请输入密码"
            />
            <button
              type="button"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-500 hover:text-ink-900"
              :aria-label="show ? '隐藏密码' : '显示密码'"
              @click="show = !show"
            >
              <EyeOff v-if="show" class="h-4 w-4" />
              <Eye v-else class="h-4 w-4" />
            </button>
          </div>
        </div>
        <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-600" role="alert">{{ error }}</p>
        <button type="submit" class="btn-primary !mt-6 h-11 w-full text-[15px]" :disabled="busy">
          {{ busy ? '登录中…' : '登录' }}
        </button>
        <p v-if="api.mock" class="text-center text-xs text-ink-400">演示模式：任意用户名和密码均可登录</p>
      </form>
    </div>
  </div>
</template>
