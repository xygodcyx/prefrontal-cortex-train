<script setup lang="ts">
defineProps<{ d: string }>()
</script>

<template>
  <span class="ico">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.3"
      stroke-linecap="round"
      stroke-linejoin="round"
      v-html="d"
    />
  </span>
</template>
