<script setup lang="ts">
import { computed } from 'vue'

import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronUp, PencilLine } from 'lucide-vue-next'

import type { Activity } from '@/state/session'

import {
  activities,
  draft,
  isWebhookPage,
  selected,
  selectedId,
  webhookDraft
} from '@/state/session'

import CallView from './CallView.vue'
import WebhookView from './WebhookView.vue'

const isOpen = defineModel<boolean>('open', { required: true })

const view = computed(() => {
  if (selected.value !== undefined) {
    return selected.value
  }
  if (isWebhookPage.value) {
    return 'error' in webhookDraft.value ? undefined : webhookDraft.value
  }
  return draft.value
})

function getTitle(activity: Activity): string {
  if (activity.kind === 'call') {
    return activity.operation.id
  }
  const event = activity.events.at(0)
  if (event === undefined) {
    return 'webhook'
  }
  if (event.type === 'status') {
    return `status: ${event.status}`
  }
  return event.type === 'message' ? `message: ${event.content.type}` : event.type
}

function hasFailed(activity: Activity): boolean {
  return activity.kind === 'call'
    ? activity.outcome?.isOk === false
    : activity.events.some((event) => event.type === 'status' && event.status === 'failed')
}

function getState(activity: Activity): string {
  if (activity.kind === 'webhook') {
    return 'received'
  }
  if (activity.outcome === undefined) {
    return 'running'
  }
  return activity.outcome.isOk ? 'worked' : 'failed'
}
</script>

<template>
  <section
    aria-label="Under the hood"
    class="hood flex min-h-0 flex-col bg-hood text-hood-text"
  >
    <header
      class="flex min-h-10 flex-none items-center justify-between border-b border-hood-line pr-2 pl-4"
    >
      <h2 class="font-semibold">
        Under the hood
        <span class="ml-2 hidden text-[13px] font-normal text-hood-muted sm:inline">
          What the library does for you, while you write
        </span>
      </h2>
      <button
        type="button"
        class="icon-btn max-lg:hidden"
        :aria-label="isOpen ? 'Hide the panel' : 'Show the panel'"
        :aria-expanded="isOpen"
        @click="isOpen = !isOpen"
      >
        <ChevronDown
          v-if="isOpen"
          :size="18"
        />
        <ChevronUp
          v-else
          :size="18"
        />
      </button>
    </header>

    <div
      v-if="isOpen"
      class="flex min-h-0 flex-1 max-xl:flex-col"
    >
      <nav
        aria-label="Activity"
        class="flex flex-none gap-0.5 overflow-auto border-hood-line p-2 max-xl:border-b xl:w-48 xl:flex-col xl:border-r"
      >
        <button
          type="button"
          class="flex min-h-9 flex-none items-center gap-2.5 rounded-md px-2.5 text-left hover:bg-hood-raised aria-pressed:bg-hood-line"
          :aria-pressed="selected === undefined"
          @click="selectedId = undefined"
        >
          <PencilLine
            :size="15"
            class="flex-none text-mint"
          />
          Your draft
        </button>
        <button
          v-for="activity in activities"
          :key="activity.id"
          type="button"
          class="flex min-h-9 flex-none items-center gap-2.5 rounded-md px-2.5 text-left hover:bg-hood-raised aria-pressed:bg-hood-line"
          :aria-pressed="selectedId === activity.id"
          :title="`${activity.time}, ${getState(activity)}`"
          @click="selectedId = activity.id"
        >
          <ArrowUpRight
            v-if="activity.kind === 'call'"
            :size="15"
            class="flex-none"
            :class="hasFailed(activity) ? 'text-coral' : 'text-sky'"
            aria-label="Call"
          />
          <ArrowDownLeft
            v-else
            :size="15"
            class="flex-none"
            :class="hasFailed(activity) ? 'text-coral' : 'text-amber'"
            aria-label="Webhook"
          />
          <span
            class="min-w-0 truncate font-mono text-[12px]"
            :class="{ 'text-coral': hasFailed(activity) }"
          >
            {{ getTitle(activity) }}
          </span>
          <span
            v-if="activity.kind === 'call' && activity.isLive"
            class="ml-auto rounded bg-amber/20 px-1 text-[11px] text-amber"
          >
            live
          </span>
        </button>
      </nav>

      <CallView
        v-if="view?.kind === 'call'"
        :key="selectedId ?? 'draft'"
        :call="view"
        :is-draft="selected === undefined"
      />
      <WebhookView
        v-else-if="view"
        :webhook="view"
      />
      <p
        v-else
        class="p-4 text-hood-muted"
      >
        Fix the JSON to see the events.
      </p>
    </div>
  </section>
</template>
