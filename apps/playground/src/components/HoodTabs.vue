<script setup lang="ts" generic="Id extends string">
defineProps<{ tabs: { id: Id; label: string }[]; label: string }>()
const model = defineModel<Id>({ required: true })
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="flex gap-0.5"
  >
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="min-h-7 rounded-md px-2.5 text-[13px] text-hood-muted hover:text-hood-text aria-pressed:bg-hood-line aria-pressed:text-hood-text"
      :aria-pressed="model === tab.id"
      @click="model = tab.id"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
