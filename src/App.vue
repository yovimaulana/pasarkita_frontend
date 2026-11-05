<script setup>
import { useRoute } from 'vue-router'
import { computed } from 'vue'
import { toasts } from '@/composables/useToast'
import AppShell from '@/layouts/AppShell.vue'
const route = useRoute()
const bare = computed(() => route.meta.bare)
</script>
<template>
  <router-view v-if="bare" />
  <AppShell v-else><router-view /></AppShell>
</template>
