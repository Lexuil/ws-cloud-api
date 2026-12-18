<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useData, withBase } from 'vitepress'

// The files in Markdown are written by the build.
const isAvailable = import.meta.env.PROD

const { page } = useData()
const url = computed(() => withBase(`/${page.value.relativePath}`))
const state = ref<'idle' | 'copied' | 'failed'>('idle')
const labels = { copied: 'Copied', failed: 'Could not copy', idle: 'Copy as Markdown' }

watch(url, () => {
  state.value = 'idle'
})

async function readMarkdown(): Promise<Blob> {
  const response = await fetch(url.value)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return new Blob([await response.text()], { type: 'text/plain' })
}

async function copy(): Promise<void> {
  try {
    // Safari only allows it when the promise is created during the click.
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': readMarkdown() })])
    state.value = 'copied'
  } catch {
    state.value = 'failed'
  }
}
</script>

<template>
  <div
    v-if="isAvailable"
    class="page-actions"
  >
    <button
      type="button"
      aria-live="polite"
      @click="copy"
    >
      {{ labels[state] }}
    </button>
    <a
      :href="url"
      target="_blank"
      >View as Markdown</a
    >
  </div>
</template>

<style scoped>
.page-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}

.page-actions > * {
  padding: 4px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 500;
  line-height: 22px;
}

.page-actions > :hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
</style>
