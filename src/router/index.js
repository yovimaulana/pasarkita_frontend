import { createRouter, createWebHistory } from 'vue-router'
import { NAV } from './nav'
import { useAuth } from '@/composables/useAuth'
import { expirePendingInvoices } from '@/services/store'
const mods = import.meta.glob('../modules/**/*.vue')
const load = m => mods[`../modules/${m}.vue`] || mods['../modules/common/Soon.vue']
const routes = [
  ...NAV.map(n => ({ path: n.to, component: load(n.mod), meta: { roles: n.roles, title: n.label, tipe: n.tipe } })),
  { path: '/masuk', component: load('auth/LoginPage'), meta: { bare: true, guest: true } },
  { path: '/daftar', component: load('auth/RegisterPage'), meta: { bare: true, guest: true } },
  { path: '/reset-password', component: load('auth/ResetPassword'), meta: { bare: true } },
  { path: '/status-verifikasi', component: load('auth/VerificationStatus'), meta: { bare: true } },
  { path: '/:p(.*)*', redirect: '/' }
]
const router = createRouter({ history: createWebHistory(), routes, scrollBehavior: () => ({ top: 0 }) })
router.beforeEach(to => {
  expirePendingInvoices()
  const { user } = useAuth(), roles = to.meta.roles
  if (!roles || roles.includes('*')) return true
  if (!user.value) return { path: '/masuk', query: { redirect: to.fullPath } }
  if (user.value.status !== 'VERIFIED') return '/status-verifikasi'
  return roles.includes(user.value.role) ? true : '/'
})
export default router
