<script setup lang="ts">
import { computed, ref } from 'vue'

import { Check, Copy } from 'lucide-vue-next'

import type { Language, TokenKind } from '@/lib/highlight'

import { highlight } from '@/lib/highlight'

const { language, text } = defineProps<{ text: string; language: Language; label: string }>()

const colors: Record<TokenKind, string> = {
  comment: 'text-hood-muted',
  key: 'text-mint',
  keyword: 'text-sky',
  number: 'text-sky',
  plain: '',
  string: 'text-amber'
}

const tokens = computed(() => highlight(text, language))
const copyState = ref<'idle' | 'copied' | 'failed'>('idle')

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    copyState.value = 'copied'
  } catch {
    copyState.value = 'failed'
  }
  setTimeout(() => {
    copyState.value = 'idle'
  }, 1500)
}
</script>

<template>
  <div class="flex min-h-0 items-start">
    <pre
      tabindex="0"
      :aria-label="label"
      class="max-h-full min-w-0 flex-1 self-stretch overflow-y-auto py-1 pb-4 pl-4 font-mono text-[12px] leading-[1.7] wrap-anywhere whitespace-pre-wrap"
    ><code><span
      v-for="(token, index) in tokens"
      :key="index"
      :class="colors[token.kind]"
    >{{ token.text }}</span></code></pre>
    <button
      type="button"
      class="icon-btn mr-2"
      :aria-label="copyState === 'copied' ? 'Copied' : `Copy ${label}`"
      :title="copyState === 'failed' ? 'The browser blocked the clipboard' : `Copy ${label}`"
      @click="copy"
    >
      <Check
        v-if="copyState === 'copied'"
        :size="15"
        class="text-mint"
      />
      <Copy
        v-else
        :size="15"
        :class="{ 'text-coral': copyState === 'failed' }"
      />
    </button>
  </div>
</template>
