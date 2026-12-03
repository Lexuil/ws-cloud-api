<script setup lang="ts">
import { computed } from 'vue'

import type { Segment } from '@/lib/rich-text'

import { parseRichText } from '@/lib/rich-text'

const { text } = defineProps<{ text: string }>()

const tags: Record<Segment['style'], string> = {
  bold: 'strong',
  code: 'code',
  italic: 'em',
  link: 'span',
  plain: 'span',
  strike: 's'
}
const segments = computed(() => parseRichText(text))
</script>

<template>
  <span class="wrap-anywhere whitespace-pre-wrap"
    ><component
      :is="tags[segment.style]"
      v-for="(segment, index) in segments"
      :key="index"
      :class="{
        'font-mono text-[12px]': segment.style === 'code',
        'text-chat-link underline': segment.style === 'link'
      }"
      >{{ segment.text }}</component
    ></span
  >
</template>
