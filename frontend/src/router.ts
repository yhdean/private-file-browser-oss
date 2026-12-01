import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { api } from '@/api'
import { onUnauthorized } from '@/api/http'
import { loadSession, state } from '@/store'

const router = createRouter({
  // Mock 演示构建可直接静态托管，使用 hash 路由；接入后端时由 Flask 在 /_ui/ 下提供
  history: api.mock ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      children: [
        { path: '', name: 'files', component: () => import('@/views/FilesView.vue'), meta: { title: '我的文件' } },
        { path: 'shares', name: 'shares', component: () => import('@/views/SharesView.vue'), meta: { title: '分享管理' } },
        { path: 'trash', name: 'trash', component: () => import('@/views/TrashView.vue'), meta: { title: '回收站' } },
        { path: 'settings', name: 'settings', component: () => import('@/views/SettingsView.vue'), meta: { title: '预览设置' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  let authed = false
  try {
    authed = (await loadSession()).authenticated
  } catch {
    authed = false
  }
  if (!to.meta.public && !authed) return { name: 'login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} }
  if (to.name === 'login' && authed) return { name: 'files' }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 私人文件库` : '私人文件库'
})

onUnauthorized(() => {
  if (state.session) state.session.authenticated = false
  if (router.currentRoute.value.name !== 'login') router.push({ name: 'login' })
})

export default router
