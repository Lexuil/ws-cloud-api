<script setup lang="ts">
import { samples } from '@/lib/webhooks'
import { selectedId, webhookText } from '@/state/session'

function choose(sample: (typeof samples)[number]): void {
  webhookText.value = JSON.stringify(sample.payload(), undefined, 2)
  selectedId.value = undefined
}
</script>

<template>
  <section
    aria-label="Inspect a webhook"
    class="flex min-h-0 min-w-0 flex-col overflow-y-auto bg-panel px-6 py-5"
  >
    <div class="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4">
      <header>
        <div class="flex flex-wrap items-baseline gap-x-3">
          <h1 class="text-[22px] leading-tight font-semibold tracking-tight">Inspect a webhook</h1>
          <code class="font-mono text-[12.5px] text-brand">parseWebhook()</code>
        </div>
        <p class="mt-1 text-muted">
          Paste what Meta sends to your server, or choose an example. It stays in your browser.
        </p>
      </header>
      <div
        role="group"
        aria-label="Examples"
        class="flex flex-wrap gap-1.5"
      >
        <button
          v-for="sample in samples"
          :key="sample.name"
          type="button"
          class="min-h-8 rounded-full border px-3 text-[13px] hover:bg-sunken"
          @click="choose(sample)"
        >
          {{ sample.name }}
        </button>
      </div>
      <textarea
        v-model="webhookText"
        aria-label="Body of the webhook"
        spellcheck="false"
        class="control control-mono min-h-48 flex-1 resize-none leading-relaxed"
        @input="selectedId = undefined"
      />
    </div>
  </section>
</template>
