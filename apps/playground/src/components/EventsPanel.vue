<script setup lang="ts">
import type { WebhookEvent } from 'ws-cloud-api/webhooks'

import { webhookDraft } from '@/state/session'

function describe(event: WebhookEvent): string {
  switch (event.type) {
    case 'message': {
      const { from } = event
      return `${event.content.type} from ${from.name ?? from.phone ?? from.userId ?? 'someone'}`
    }
    case 'status': {
      const reason = event.errors.at(0)
      return reason === undefined
        ? event.status
        : `${event.status}: ${reason.category} (${reason.metaCode})`
    }
    case 'unknown': {
      return `The library does not cover "${event.field}" yet. Its content is in "raw".`
    }
    default: {
      return 'An event of the account'
    }
  }
}
</script>

<template>
  <section
    aria-label="Events"
    aria-live="polite"
    class="min-h-0 overflow-y-auto bg-canvas p-4"
  >
    <h2 class="mb-2 text-[13px] font-semibold text-muted">Events</h2>
    <p
      v-if="'error' in webhookDraft"
      class="rounded-lg bg-danger-soft p-4 text-danger"
    >
      This is not valid JSON. {{ webhookDraft.error }}
    </p>
    <p
      v-else-if="webhookDraft.events.length === 0"
      class="rounded-lg border border-dashed p-4 text-muted"
    >
      There are no events. Paste the whole body, with its "entry".
    </p>
    <ol
      v-else
      class="grid gap-2"
    >
      <li
        v-for="(event, index) in webhookDraft.events"
        :key="index"
        class="rounded-lg border bg-panel p-3"
      >
        <p class="font-mono text-[13px] font-semibold text-brand">{{ event.type }}</p>
        <p class="wrap-anywhere">{{ describe(event) }}</p>
      </li>
    </ol>
  </section>
</template>
