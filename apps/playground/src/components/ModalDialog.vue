<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

import { X } from 'lucide-vue-next'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

const dialog = useTemplateRef('dialog')

onMounted(() => {
  dialog.value?.showModal()
})

function closeFromBackdrop(event: MouseEvent): void {
  if (event.target === dialog.value) {
    emit('close')
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="title"
    class="max-h-[85dvh] w-[min(30rem,calc(100vw-2rem))] overflow-hidden rounded-xl border bg-panel p-0 text-ink shadow-2xl"
    @cancel.prevent="emit('close')"
    @mousedown="closeFromBackdrop"
  >
    <div class="flex max-h-[85dvh] flex-col">
      <header class="flex items-center justify-between gap-4 border-b py-3 pr-3 pl-5">
        <h2 class="text-base font-semibold">{{ title }}</h2>
        <button
          type="button"
          class="icon-btn"
          aria-label="Close"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </header>
      <div class="overflow-y-auto p-5">
        <slot />
      </div>
    </div>
  </dialog>
</template>
