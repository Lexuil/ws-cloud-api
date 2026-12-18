<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { FileText, Image, Mic, Play, Sticker } from 'lucide-vue-next'

import type { Media } from '@/lib/bubble'

import { toPreviewUrl } from '@/operations/samples'
import { uploadedFiles } from '@/state/conversation'

const { media } = defineProps<{ media: Media }>()

const hasFailed = ref(false)
const url = computed(() => {
  if (media.link !== undefined) {
    return media.link.startsWith('https://') ? toPreviewUrl(media.link) : undefined
  }
  return media.id === undefined ? undefined : uploadedFiles.get(media.id)
})
const name = computed(
  () => media.filename ?? media.link?.split('/').at(-1) ?? (media.id ? `ID ${media.id}` : 'File')
)

watch(url, () => {
  hasFailed.value = false
})
</script>

<template>
  <div
    v-if="media.kind === 'document'"
    class="flex items-center gap-2.5 rounded-md bg-ink/6 p-2.5"
  >
    <FileText
      :size="26"
      class="flex-none text-danger"
    />
    <span class="truncate font-medium">{{ name }}</span>
  </div>
  <div
    v-else-if="media.kind === 'audio'"
    class="flex w-56 max-w-full items-center gap-2.5 py-1.5 pr-1 pl-1"
  >
    <Play
      :size="20"
      class="flex-none fill-current text-muted"
    />
    <span class="flex flex-1 items-center gap-[2px]">
      <span
        v-for="index in 28"
        :key="index"
        class="w-[3px] flex-none rounded bg-control"
        :style="{ height: `${5 + ((index * 7) % 15)}px` }"
      />
    </span>
    <Mic
      :size="16"
      class="flex-none text-brand"
    />
  </div>
  <img
    v-else-if="url && !hasFailed && media.kind !== 'video'"
    :src="url"
    :alt="name"
    class="w-full rounded-md object-cover"
    :class="media.kind === 'sticker' ? 'max-w-32' : 'max-h-44'"
    @error="hasFailed = true"
  />
  <video
    v-else-if="url && !hasFailed"
    :src="url"
    controls
    class="max-h-44 w-full rounded-md bg-black"
    @error="hasFailed = true"
  />
  <div
    v-else
    class="grid h-28 w-full place-items-center rounded-md bg-ink/8 text-muted"
  >
    <span class="grid max-w-full justify-items-center gap-1 px-3 text-[12px]">
      <Play
        v-if="media.kind === 'video'"
        :size="26"
      />
      <Sticker
        v-else-if="media.kind === 'sticker'"
        :size="26"
      />
      <Image
        v-else
        :size="26"
      />
      <span class="max-w-full truncate">{{ name }}</span>
    </span>
  </div>
</template>
