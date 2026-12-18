<script setup lang="ts">
import type { Webhook } from '@/state/session'

import { toDisplayJson } from '@/lib/data'

import CodeBlock from './CodeBlock.vue'
import HoodColumn from './HoodColumn.vue'

defineProps<{ webhook: Webhook }>()

/** `raw` repeats what the first column already shows. */
function withoutRaw(events: Webhook['events']): string {
  return toDisplayJson(
    events.map((event) =>
      event.type === 'unknown'
        ? event
        : Object.fromEntries(Object.entries(event).filter(([key]) => key !== 'raw'))
    )
  )
}
</script>

<template>
  <div class="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-3 lg:overflow-hidden">
    <HoodColumn
      title="Webhook from Meta"
      details="POST to your server"
    >
      <CodeBlock
        class="flex-1"
        :text="toDisplayJson(webhook.payload)"
        language="json"
        label="the webhook"
      />
    </HoodColumn>
    <HoodColumn
      title="parseWebhook"
      :details="webhook.events.length === 1 ? '1 event' : `${webhook.events.length} events`"
    >
      <CodeBlock
        class="flex-1"
        :text="withoutRaw(webhook.events)"
        language="json"
        label="the events"
      />
    </HoodColumn>
    <HoodColumn title="Your code">
      <CodeBlock
        class="flex-1"
        :text="webhook.code"
        language="ts"
        label="your code"
      />
    </HoodColumn>
  </div>
</template>
