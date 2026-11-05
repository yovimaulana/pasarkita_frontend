<script setup>defineProps({ open: Boolean, title: String }); defineEmits(['close'])</script>
<template><div v-if="open" class="modal" @click.self="$emit('close')"><div class="card box" role="dialog" aria-modal="true" :aria-label="title">
  <div class="row2" style="justify-content:space-between;margin-bottom:12px"><h2>{{ title }}</h2><button class="btn ghost sm" @click="$emit('close')" aria-label="Tutup">✕</button></div><slot /></div></div></template>
