<script setup lang="ts">
defineProps<{ title: string; details?: string }>()
</script>

<template>
  <section
    :aria-label="title"
    class="flex min-h-56 min-w-0 flex-col border-hood-line not-first:border-t lg:min-h-0 lg:not-first:border-t-0 lg:not-first:border-l"
  >
    <header class="flex min-h-11 flex-none items-center gap-3 px-4">
      <h3 class="font-semibold whitespace-nowrap">{{ title }}</h3>
      <span class="truncate text-[13px] text-hood-muted">{{ details }}</span>
      <div class="ml-auto flex flex-none gap-1"><slot name="actions" /></div>
    </header>
    <div class="flex min-h-0 flex-1 flex-col"><slot /></div>
  </section>
</template>
