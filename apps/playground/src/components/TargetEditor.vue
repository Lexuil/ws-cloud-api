<script setup lang="ts">
import { computed, ref } from 'vue'

import { operation, target } from '@/state/session'

import LookupDialog from './LookupDialog.vue'

const isChoosing = ref(false)
const allowsUserId = computed(() => operation.value.target !== 'phone')
const isUserId = computed(() => allowsUserId.value && target.isUserId)
</script>

<template>
  <fieldset class="grid gap-4 border-b pb-5">
    <div>
      <legend class="mb-1.5 font-semibold">To</legend>
      <div class="flex gap-2">
        <div
          v-if="allowsUserId"
          class="segmented"
        >
          <button
            type="button"
            :aria-pressed="!isUserId"
            @click="target.isUserId = false"
          >
            Phone
          </button>
          <button
            type="button"
            :aria-pressed="isUserId"
            @click="target.isUserId = true"
          >
            User ID
          </button>
        </div>
        <input
          v-if="isUserId"
          v-model.trim="target.userId"
          aria-label="User ID"
          class="control control-mono"
          placeholder="US.13491208655302741918"
          autocomplete="off"
        />
        <input
          v-else
          v-model.trim="target.phone"
          type="tel"
          aria-label="Phone number"
          class="control control-mono"
          placeholder="With the country code"
          autocomplete="off"
        />
      </div>
      <p
        v-if="isUserId"
        class="mt-1 text-[13px] text-muted"
      >
        Some users hide their phone number. You get this ID in the webhooks.
      </p>
    </div>

    <details
      v-if="operation.target !== 'user'"
      :open="target.replyTo !== ''"
    >
      <summary class="text-muted hover:text-ink">Reply to a message</summary>
      <div class="mt-2 flex gap-2">
        <input
          v-model.trim="target.replyTo"
          aria-label="ID of the message to reply to"
          class="control control-mono"
          placeholder="wamid.ID"
          autocomplete="off"
        />
        <button
          type="button"
          class="btn"
          @click="isChoosing = true"
        >
          Choose
        </button>
      </div>
    </details>

    <details
      v-if="operation.target !== 'user'"
      :open="target.callbackData !== ''"
    >
      <summary class="text-muted hover:text-ink">Your own data</summary>
      <input
        v-model.trim="target.callbackData"
        aria-label="Data that comes back in the status webhooks"
        class="control control-mono mt-2"
        placeholder="order-42"
        maxlength="512"
        autocomplete="off"
      />
      <p class="mt-1 text-[13px] text-muted">
        It comes back in the status webhooks of the message. Do not put personal data in it.
      </p>
    </details>

    <LookupDialog
      v-if="isChoosing"
      kind="receivedMessages"
      @close="isChoosing = false"
      @choose="
        (item) => {
          target.replyTo = item.value
          isChoosing = false
        }
      "
    />
  </fieldset>
</template>
