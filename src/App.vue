<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <!-- 按 path 重建页面；仅 query 变化（如排行榜切换榜位）时不重建 -->
  <RouterView :key="$route.path" />
</template>
