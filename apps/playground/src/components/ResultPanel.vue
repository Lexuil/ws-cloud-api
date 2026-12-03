<script setup lang="ts">
import { computed } from 'vue'

import type { Data } from '@/lib/data'

import { asData, formatBytes, isData } from '@/lib/data'
import { isRunning, operation, selected } from '@/state/session'

const outcome = computed(() => {
  const activity = selected.value
  return activity?.kind === 'call' && activity.operation === operation.value
    ? activity.outcome
    : undefined
})

/** The list of a page, such as `templates`, or the result when it is already a list. */
const items = computed((): Data[] | undefined => {
  const value = outcome.value?.isOk === true ? outcome.value.value : undefined
  const list = Array.isArray(value) ? value : Object.values(asData(value)).find(Array.isArray)
  const isPage = Array.isArray(value) || Object.keys(asData(value)).some((key) => key === 'after')
  return isPage && list?.every(isData) === true ? list.filter(isData) : undefined
})
const hasMore = computed(
  () => outcome.value?.isOk === true && asData(outcome.value.value)['after'] !== undefined
)

function getEntries(item: Data): [string, unknown][] {
  return Object.entries(item).filter(([key, value]) => value !== undefined && key !== 'raw')
}

function isImage(key: string, value: unknown): value is string {
  return /image|picture/i.test(key) && typeof value === 'string' && /^(https|data):/.test(value)
}

function format(value: unknown): string {
  if (value instanceof Date) {
    return value.toLocaleString()
  }
  if (value instanceof Blob) {
    return `${value.type || 'File'}, ${formatBytes(value.size)}`
  }
  return typeof value === 'object' ? JSON.stringify(value, undefined, 1) : String(value)
}
</script>

<template>
  <section
    aria-label="Result"
    aria-live="polite"
    class="flex min-h-0 flex-col overflow-y-auto bg-canvas p-4"
  >
    <h2 class="mb-2 text-[13px] font-semibold text-muted">Result</h2>

    <p
      v-if="outcome === undefined"
      class="m-auto max-w-60 text-center text-[13px] text-muted"
    >
      {{ isRunning ? 'Running...' : 'Run the operation to see its result here.' }}
    </p>

    <div
      v-else-if="!outcome.isOk"
      class="rounded-lg bg-danger-soft p-4 text-danger"
    >
      <p class="font-mono text-[13px] font-semibold">{{ outcome.error.code }}</p>
      <p class="mt-1">{{ outcome.error.message }}</p>
      <p
        v-if="outcome.error.code === 'API_ERROR' && outcome.error.details"
        class="mt-2"
      >
        {{ outcome.error.details }}
      </p>
      <ul
        v-if="outcome.error.code === 'VALIDATION_ERROR'"
        class="mt-2 list-disc pl-4"
      >
        <li
          v-for="(issue, index) in outcome.error.issues"
          :key="index"
        >
          {{ issue.message }}
        </li>
      </ul>
    </div>

    <template v-else-if="items">
      <p
        v-if="items.length === 0"
        class="rounded-lg border border-dashed p-4 text-muted"
      >
        It worked, and the list is empty.
      </p>
      <ul class="grid gap-2">
        <li
          v-for="(item, index) in items"
          :key="index"
          class="rounded-lg border bg-panel p-3"
        >
          <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
            <template
              v-for="[key, value] in getEntries(item)"
              :key="key"
            >
              <dt class="text-muted">{{ key }}</dt>
              <dd class="line-clamp-4 wrap-anywhere">{{ format(value) }}</dd>
            </template>
          </dl>
        </li>
      </ul>
      <p
        v-if="hasMore"
        class="mt-3 text-[13px] text-muted"
      >
        There are more. Use the "after" of the result as the cursor.
      </p>
    </template>

    <dl
      v-else-if="isData(outcome.value) && getEntries(outcome.value).length > 0"
      class="grid gap-3 rounded-lg border bg-panel p-4"
    >
      <div
        v-for="[key, value] in getEntries(outcome.value)"
        :key="key"
      >
        <dt class="text-[13px] text-muted">{{ key }}</dt>
        <dd>
          <img
            v-if="isImage(key, value)"
            :src="value"
            :alt="key"
            class="mt-1 size-36 rounded-md border"
          />
          <span
            v-else
            class="block max-h-72 overflow-y-auto wrap-anywhere whitespace-pre-wrap"
            :class="{ 'font-mono text-[12px]': typeof value === 'object' }"
            >{{ format(value) }}</span
          >
        </dd>
      </div>
    </dl>

    <p
      v-else
      class="rounded-lg bg-brand-soft p-4"
    >
      It worked. This method returns nothing else.
    </p>
  </section>
</template>
