<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef } from 'vue'

import type { WhatsAppError } from 'ws-cloud-api'

import { Search } from 'lucide-vue-next'

import type { Lookup } from '@/operations/define'
import type { LookupItem } from '@/state/session'

import { matchesQuery } from '@/lib/search'
import { lookUp } from '@/state/session'

import ModalDialog from './ModalDialog.vue'

const { kind } = defineProps<{ kind: Lookup }>()
const emit = defineEmits<{ close: []; choose: [item: LookupItem] }>()

const titles: Record<Lookup, string> = {
  flows: 'Choose a Flow',
  qrCodes: 'Choose a QR code',
  receivedMessages: 'Choose a message of the customer',
  templates: 'Choose a template'
}
const emptyTexts: Record<Lookup, string> = {
  flows: 'The account has no Flows.',
  qrCodes: 'The phone number has no QR codes.',
  receivedMessages: 'The customer has not written yet. Write something in their phone first.',
  templates: 'The account has no templates.'
}
const searchHints: Record<Lookup, string> = {
  flows: 'Name or status',
  qrCodes: 'Code or message',
  receivedMessages: 'Text of the message',
  templates: 'Name, text, language or status'
}

const result = shallowRef<LookupItem[] | WhatsAppError>()

const query = ref('')
const search = useTemplateRef('search')

const matches = computed(() =>
  Array.isArray(result.value)
    ? result.value.filter(({ details, label, text }) =>
        matchesQuery(query.value, [label, details, text])
      )
    : []
)

onMounted(async () => {
  result.value = await lookUp(kind)
  await nextTick()
  search.value?.focus()
})

function chooseFirst(): void {
  const [first] = matches.value
  if (query.value.trim() !== '' && first !== undefined) {
    emit('choose', first)
  }
}
</script>

<template>
  <ModalDialog
    :title="titles[kind]"
    @close="emit('close')"
  >
    <p
      v-if="result === undefined"
      role="status"
      class="text-muted"
    >
      Loading...
    </p>
    <p
      v-else-if="!Array.isArray(result)"
      role="alert"
      class="text-danger"
    >
      {{ result.code }}: {{ result.message }}
    </p>
    <p
      v-else-if="result.length === 0"
      class="text-muted"
    >
      {{ emptyTexts[kind] }}
    </p>
    <template v-else>
      <div class="sticky -top-5 z-10 -mx-5 -mt-5 border-b bg-panel px-5 py-3">
        <div class="relative">
          <Search
            :size="16"
            class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />
          <input
            ref="search"
            v-model="query"
            type="search"
            aria-label="Search"
            :placeholder="searchHints[kind]"
            class="control pl-9"
            @keydown.enter.prevent="chooseFirst"
          />
        </div>
        <p
          role="status"
          class="mt-2 text-[13px] text-muted"
        >
          <template v-if="query.trim() === ''">{{ result.length }} in total</template>
          <template v-else-if="matches.length > 0">
            {{ matches.length }} of {{ result.length }}. Enter chooses the first one.
          </template>
          <template v-else>Nothing matches "{{ query.trim() }}".</template>
        </p>
      </div>
      <ul class="-mx-2 mt-2 grid">
        <li
          v-for="item in matches"
          :key="item.value + item.details"
        >
          <button
            type="button"
            class="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-sunken"
            @click="emit('choose', item)"
          >
            <span class="flex items-baseline justify-between gap-4">
              <span class="min-w-0 font-semibold wrap-anywhere">{{ item.label }}</span>
              <span class="max-w-1/2 shrink-0 truncate text-[13px] text-muted">{{
                item.details
              }}</span>
            </span>
            <span
              v-if="item.text"
              class="mt-0.5 block truncate text-[13px] text-muted"
              >{{ item.text }}</span
            >
          </button>
        </li>
      </ul>
    </template>
  </ModalDialog>
</template>
