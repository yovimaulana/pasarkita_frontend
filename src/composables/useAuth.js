import { reactive, computed } from 'vue'
const KEY = 'pk_user'
const state = reactive({ user: JSON.parse(localStorage.getItem(KEY) || 'null') })
export function useAuth() {
  const save = () => state.user ? localStorage.setItem(KEY, JSON.stringify(state.user)) : localStorage.removeItem(KEY)
  return {
    user: computed(() => state.user),
    isVerified: computed(() => state.user?.status === 'VERIFIED'),
    login(u) { state.user = u; save() },
    logout() { state.user = null; save() }
  }
}
