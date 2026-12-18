<script setup lang="ts">
import { onUnmounted, ref, useId, watch } from 'vue'

import { invalidInputs } from '@/state/session'

const { rows = 8, value } = defineProps<{ id: string; value: unknown; rows?: number }>()
const emit = defineEmits<{ update: [value: unknown] }>()

const text = ref('')
const error = ref<string>()
const key = useId()
let lastValue: unknown = Symbol('none')

// Only rewrites the text when the value comes from somewhere else.
watch(
  () => value,
  (next) => {
    if (error.value !== undefined || JSON.stringify(next) !== JSON.stringify(lastValue)) {
      text.value = next === undefined ? '' : JSON.stringify(next, undefined, 2)
      error.value = undefined
      lastValue = next
    }
  },
  { immediate: true }
)

// The operation cannot run with a text that is not the one on the screen.
watch(error, (message) => {
  if (message === undefined) {
    invalidInputs.delete(key)
  } else {
    invalidInputs.add(key)
  }
})
onUnmounted(() => invalidInputs.delete(key))

function update(): void {
  try {
    lastValue = text.value.trim() === '' ? undefined : (JSON.parse(text.value) as unknown)
    error.value = undefined
    emit('update', lastValue)
  } catch (cause: unknown) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}
</script>

<template>
  <div>
    <textarea
      :id="id"
      v-model="text"
      :rows="rows"
      spellcheck="false"
      autocapitalize="off"
      class="control control-mono resize-y leading-relaxed"
      :aria-invalid="error !== undefined"
      :aria-describedby="error ? `${id}-error` : undefined"
      @input="update"
    />
    <p
      v-if="error"
      :id="`${id}-error`"
      class="mt-1 text-[13px] text-danger"
    >
      Not valid JSON. {{ error }}
    </p>
  </div>
</template>
