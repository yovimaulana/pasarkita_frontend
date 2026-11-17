<script setup>
import { useRoute } from 'vue-router'
import { computed } from 'vue'
import { toasts } from '@/composables/useToast'
import AppShell from '@/layouts/AppShell.vue'
const route = useRoute()
const bare = computed(() => route.meta.bare)
</script>
<template>
  <div class="toasts" aria-live="polite" aria-atomic="false">
    <div v-for="item in toasts" :key="item.id" class="toast" :class="{ err: item.type === 'err' }" role="status">
      {{ item.msg }}
    </div>
  </div>
  <router-view v-if="bare" />
  <AppShell v-else><router-view /></AppShell>
</template>
