<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type { Body, Exchange } from '@/lib/trace'
import type { Call, Draft } from '@/state/session'

import { createCurl } from '@/lib/code'
import { formatBytes, toDisplayJson } from '@/lib/data'
import { isRunning } from '@/state/session'

import CodeBlock from './CodeBlock.vue'
import HoodColumn from './HoodColumn.vue'
import HoodTabs from './HoodTabs.vue'

const { call } = defineProps<{ call: Call | Draft; isDraft: boolean }>()

const codeTab = ref<'call' | 'file'>('call')
const requestTab = ref<'http' | 'curl'>('http')
const responseTab = ref<'result' | 'raw'>('result')
const step = ref(0)

const exchange = computed(() => call.exchanges.at(step.value) ?? call.exchanges.at(-1))

// Shows the last request, which is the one that answers the call.
watch(
  () => call.exchanges.length,
  (length) => {
    step.value = Math.max(0, length - 1)
  },
  { immediate: true }
)

function getEndpoint({ url }: Exchange): string {
  return new URL(url).pathname.split('/').findLast(Boolean) ?? ''
}

function describeBody(body: Body | undefined): string {
  switch (body?.kind) {
    case 'json': {
      return toDisplayJson(body.value)
    }
    case 'form': {
      return body.entries
        .map(([name, value]) =>
          value instanceof File
            ? `${name}: (file) ${value.name}, ${value.type}, ${formatBytes(value.size)}`
            : `${name}: ${value}`
        )
        .join('\n')
    }
    case 'file': {
      return `(file) ${body.file.type || 'unknown type'}, ${formatBytes(body.file.size)}`
    }
    default: {
      return ''
    }
  }
}

function describeRequest({ body, headers, method, url }: Exchange): string {
  const lines = Object.entries(headers).map(([name, value]) => `${name}: ${value}`)
  return [`${method} ${url}`, ...lines, '', describeBody(body)].join('\n').trimEnd()
}

const result = computed(() => {
  const { outcome } = call
  if (outcome === undefined) {
    return undefined
  }
  return outcome.isOk
    ? `// result.isOk() === true\n${toDisplayJson(outcome.value)}`
    : `// result.isErr() === true\n${toDisplayJson(outcome.error)}`
})

const resultDetails = computed(() => {
  const current = exchange.value
  if (call.outcome === undefined || current === undefined) {
    return undefined
  }
  return current.status === undefined
    ? current.failure
    : `HTTP ${current.status} · ${current.durationMs} ms`
})

/** What to do with an error, which is the reason to classify it. */
const advice: Record<string, string> = {
  ABORTED: 'You cancelled the request.',
  CONFIG_ERROR: 'The client lacks a value.',
  INVALID_RESPONSE: 'Meta answered with something unexpected.',
  NETWORK_ERROR:
    'Meta may have received the request. Do not send a message again without checking.',
  TIMEOUT: 'Meta may have received the request. Do not send a message again without checking.',
  VALIDATION_ERROR: 'The data is not valid, and nothing was sent to Meta.',
  account: 'Check the business account or the phone number.',
  auth: 'Check the access token and its permissions.',
  invalid_request: 'Fix the request. Sending it again will fail too.',
  other: 'Read the code and the details of Meta.',
  rate_limit: 'Send more slowly. The "retry" option of the client can do it for you.',
  temporary: 'Try again later. The message may have been sent, so be careful.',
  undeliverable: 'This user cannot receive the message.',
  window_closed: 'Send a template instead.'
}

const errorAdvice = computed(() => {
  const { outcome } = call
  if (outcome === undefined || outcome.isOk) {
    return undefined
  }
  const { error } = outcome
  return error.code === 'API_ERROR' ? advice[error.category] : advice[error.code]
})
</script>

<template>
  <div class="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-3 lg:overflow-hidden">
    <HoodColumn title="Your code">
      <template #actions>
        <HoodTabs
          v-model="codeTab"
          label="Amount of code"
          :tabs="[
            { id: 'call', label: 'Call' },
            { id: 'file', label: 'Whole file' }
          ]"
        />
      </template>
      <CodeBlock
        class="flex-1"
        :text="call.code[codeTab]"
        language="ts"
        label="your code"
      />
    </HoodColumn>

    <HoodColumn title="Request to Meta">
      <template #actions>
        <HoodTabs
          v-model="requestTab"
          label="Format of the request"
          :tabs="[
            { id: 'http', label: 'HTTP' },
            { id: 'curl', label: 'cURL' }
          ]"
        />
      </template>
      <div
        v-if="call.exchanges.length > 1"
        role="group"
        aria-label="Requests of this call"
        class="flex flex-none gap-1 overflow-x-auto px-4 pb-1"
      >
        <button
          v-for="(item, index) in call.exchanges"
          :key="index"
          type="button"
          class="min-h-7 flex-none rounded-md border border-hood-line px-2 font-mono text-[12px] text-hood-muted aria-pressed:border-mint aria-pressed:text-mint"
          :aria-pressed="exchange === item"
          @click="step = index"
        >
          {{ index + 1 }}. {{ item.method }} /{{ getEndpoint(item) }}
        </button>
      </div>
      <CodeBlock
        v-if="exchange"
        class="flex-1"
        :text="requestTab === 'curl' ? createCurl(exchange) : describeRequest(exchange)"
        :language="requestTab === 'curl' ? 'bash' : 'json'"
        label="the request"
      />
      <p
        v-else
        class="px-4 py-2 text-hood-muted"
      >
        {{
          call.outcome || isDraft
            ? 'The library stopped before calling Meta. Look at the result.'
            : 'Waiting for the library...'
        }}
      </p>
    </HoodColumn>

    <HoodColumn title="Response">
      <template #actions>
        <HoodTabs
          v-if="call.outcome"
          v-model="responseTab"
          label="Format of the response"
          :tabs="[
            { id: 'result', label: 'Result' },
            { id: 'raw', label: 'From Meta' }
          ]"
        />
      </template>
      <template v-if="result">
        <p
          v-if="resultDetails"
          class="flex-none px-4 pb-1 text-[13px] text-hood-muted"
        >
          {{ resultDetails }}
        </p>
        <p
          v-if="errorAdvice && responseTab === 'result'"
          class="mx-4 mb-1 flex-none rounded-md bg-coral/12 px-3 py-2 text-[13px] text-coral"
        >
          {{ errorAdvice }}
        </p>
        <CodeBlock
          v-if="responseTab === 'result'"
          class="flex-1"
          :text="result"
          language="json"
          label="the result"
        />
        <CodeBlock
          v-else-if="exchange?.response"
          class="flex-1"
          :text="describeBody(exchange.response)"
          language="json"
          label="the response of Meta"
        />
        <p
          v-else
          class="px-4 py-2 text-hood-muted"
        >
          Meta did not answer.
        </p>
      </template>
      <p
        v-else
        class="px-4 py-2 text-hood-muted"
        role="status"
      >
        {{
          isRunning && !isDraft
            ? 'Waiting for Meta...'
            : 'Run it to see what Meta answers and the Result that your code gets.'
        }}
      </p>
    </HoodColumn>
  </div>
</template>
