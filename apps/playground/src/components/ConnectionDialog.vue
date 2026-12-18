<script setup lang="ts">
import { ref, shallowRef } from 'vue'

import type { PhoneNumber } from 'ws-cloud-api'

import { WhatsAppClient } from 'ws-cloud-api'

import { connection, settings } from '@/state/connection'

import ModalDialog from './ModalDialog.vue'

const emit = defineEmits<{ close: [] }>()

// The connection only changes when the user confirms it.
const form = ref({ ...connection })
const isLoading = ref(false)
const error = ref<string>()
const phoneNumbers = shallowRef<PhoneNumber[]>()

function createClient(): WhatsAppClient {
  return new WhatsAppClient({ ...form.value })
}

async function findNumbers(): Promise<void> {
  isLoading.value = true
  error.value = undefined
  const result = await createClient().phoneNumbers.listAll({
    fields: ['display_phone_number', 'verified_name']
  })
  isLoading.value = false
  if (result.isErr()) {
    error.value = result.error.message
  } else {
    phoneNumbers.value = result.value
  }
}

/** Reads something harmless to check the credentials before using them. */
async function connect(): Promise<void> {
  isLoading.value = true
  error.value = undefined
  const client = createClient()
  const result =
    form.value.phoneNumberId === ''
      ? await client.phoneNumbers.list({ limit: 1 })
      : await client.phoneNumbers.get({ fields: ['verified_name'] })
  isLoading.value = false
  if (result.isErr()) {
    error.value = result.error.message
    return
  }
  Object.assign(connection, form.value)
  settings.isLive = true
  emit('close')
}

function forget(): void {
  form.value = { businessAccountId: '', phoneNumberId: '', token: '' }
  Object.assign(connection, form.value)
  settings.isRemembered = false
  settings.isLive = false
}
</script>

<template>
  <ModalDialog
    title="Connect to the real API"
    @close="emit('close')"
  >
    <form
      class="grid gap-4"
      @submit.prevent="connect"
    >
      <p class="rounded-lg bg-live-soft px-3.5 py-2.5 text-live">
        In live mode, the messages reach real people and the changes are real. Use a test account.
      </p>
      <p class="text-muted">
        You find these values in the
        <a
          href="https://developers.facebook.com/apps"
          target="_blank"
          rel="noopener"
          class="link"
          >Meta App Dashboard</a
        >, in WhatsApp &gt; API Setup. They go straight from your browser to Meta.
      </p>

      <div>
        <label
          for="token"
          class="mb-1.5 block font-semibold"
          >Access token</label
        >
        <input
          id="token"
          v-model.trim="form.token"
          type="password"
          required
          autocomplete="off"
          class="control control-mono"
        />
      </div>
      <div>
        <label
          for="business-account-id"
          class="mb-1.5 block font-semibold"
          >Business account ID</label
        >
        <div class="flex gap-2">
          <input
            id="business-account-id"
            v-model.trim="form.businessAccountId"
            inputmode="numeric"
            autocomplete="off"
            class="control control-mono"
          />
          <button
            type="button"
            class="btn"
            :disabled="isLoading || form.token === '' || form.businessAccountId === ''"
            @click="findNumbers"
          >
            Find my numbers
          </button>
        </div>
        <p class="mt-1 text-[13px] text-muted">For templates, Flows and the list of numbers.</p>
      </div>
      <div>
        <label
          for="phone-number-id"
          class="mb-1.5 block font-semibold"
          >Phone number ID</label
        >
        <input
          id="phone-number-id"
          v-model.trim="form.phoneNumberId"
          inputmode="numeric"
          autocomplete="off"
          class="control control-mono"
        />
        <ul
          v-if="phoneNumbers"
          class="mt-2 grid gap-1"
        >
          <li
            v-for="phoneNumber in phoneNumbers"
            :key="phoneNumber.id"
          >
            <button
              type="button"
              class="flex w-full justify-between gap-3 rounded-md border px-3 py-2 text-left hover:bg-sunken aria-pressed:border-brand aria-pressed:bg-brand-soft"
              :aria-pressed="form.phoneNumberId === phoneNumber.id"
              @click="form.phoneNumberId = phoneNumber.id"
            >
              <span class="font-semibold">{{ phoneNumber.verified_name }}</span>
              <span class="text-muted">{{ phoneNumber.display_phone_number }}</span>
            </button>
          </li>
        </ul>
        <p class="mt-1 text-[13px] text-muted">For messages, files and the settings of a number.</p>
      </div>

      <label class="flex cursor-pointer items-start gap-2.5">
        <input
          v-model="settings.isRemembered"
          type="checkbox"
          class="mt-0.5 size-4 accent-brand"
        />
        <span>
          Keep them until I close this tab
          <span class="block text-[13px] text-muted">Otherwise, a reload forgets them.</span>
        </span>
      </label>

      <p
        v-if="error"
        role="alert"
        class="rounded-lg bg-danger-soft px-3.5 py-2.5 wrap-anywhere text-danger"
      >
        {{ error }}
      </p>

      <div class="flex justify-between gap-2">
        <button
          v-if="connection.token"
          type="button"
          class="btn"
          @click="forget"
        >
          Forget them
        </button>
        <button
          type="submit"
          class="btn btn-primary ml-auto"
          :disabled="isLoading || (form.phoneNumberId === '' && form.businessAccountId === '')"
        >
          {{ isLoading ? 'Checking...' : 'Check and use live mode' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
