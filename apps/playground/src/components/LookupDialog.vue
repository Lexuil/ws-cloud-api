<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'

import type { WhatsAppError } from 'ws-cloud-api'

import type { Lookup } from '@/operations/define'
import type { LookupItem } from '@/state/session'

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

const result = shallowRef<LookupItem[] | WhatsAppError>()

onMounted(async () => {
  result.value = await lookUp(kind)
})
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
    <ul
      v-else
      class="-m-2 grid"
    >
      <li
        v-for="item in result"
        :key="item.value + item.details"
      >
        <button
          type="button"
          class="flex w-full items-baseline justify-between gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-sunken"
          @click="emit('choose', item)"
        >
          <span class="truncate font-semibold">{{ item.label }}</span>
          <span class="shrink-0 text-[13px] text-muted">{{ item.details }}</span>
        </button>
      </li>
    </ul>
  </ModalDialog>
</template>
