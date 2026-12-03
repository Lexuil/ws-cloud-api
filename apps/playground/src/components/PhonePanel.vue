<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'

import { CheckCheck, RotateCcw, SendHorizontal, Smile } from 'lucide-vue-next'

import type { Action, Bubble } from '@/lib/bubble'
import type { ChatMessage } from '@/state/conversation'

import { settings } from '@/state/connection'
import { isTyping, messages } from '@/state/conversation'
import {
  clearActivity,
  draftBubble,
  isRunning,
  reactAsCustomer,
  replyAsCustomer,
  selected,
  selectedId,
  showFailure,
  writeAsCustomer
} from '@/state/session'

import ChatBubble from './ChatBubble.vue'

const text = ref('')
const notice = ref<string>()
const list = shallowRef<{ messageId: string; content: NonNullable<Bubble['list']> }>()
const chat = useTemplateRef('chat')
const sheet = useTemplateRef('sheet')

/** Why the message of the form did not reach the chat. */
const rejection = computed(() => {
  const activity = selected.value
  return activity?.kind === 'call' && activity.outcome?.isOk === false
    ? activity.outcome.error.code
    : undefined
})
const draftLabel = computed(() => {
  if (rejection.value === undefined) {
    return 'Draft. Send it to use it.'
  }
  return rejection.value === 'TIMEOUT' || rejection.value === 'NETWORK_ERROR'
    ? 'Nobody knows if it was sent. The response tells why.'
    : 'Not sent. The response tells why.'
})
// The draft becomes a message when Meta accepts it.
const visibleDraft = computed(() =>
  selectedId.value === undefined || rejection.value !== undefined ? draftBubble.value : undefined
)

watch(
  [() => messages.length, visibleDraft, isTyping],
  async () => {
    await nextTick()
    chat.value?.scrollTo({ behavior: 'smooth', top: chat.value.scrollHeight })
  },
  { immediate: true }
)

watch(list, async (value) => {
  if (value !== undefined) {
    await nextTick()
    sheet.value?.focus()
  }
})

function act(action: Action, message: ChatMessage): void {
  notice.value = undefined
  if (action.reply !== undefined) {
    replyAsCustomer(action.reply, action.echo ?? action.label, message.id)
  } else if (action.url === undefined) {
    notice.value = 'This stays in the phone, so your server does not get a webhook.'
  } else {
    notice.value = `Opens ${action.url}. Your server does not get a webhook.`
  }
}

function chooseRow(row: NonNullable<Bubble['list']>['sections'][number]['rows'][number]): void {
  const messageId = list.value?.messageId
  list.value = undefined
  replyAsCustomer(row.reply, row.title, messageId)
}

function write(): void {
  const value = text.value.trim()
  if (value !== '') {
    writeAsCustomer(value)
    text.value = ''
  }
}

const statusLabels: Record<string, string> = {
  accepted: 'Accepted by Meta',
  delivered: 'Delivered',
  read: 'Read',
  sent: 'Sent'
}
</script>

<template>
  <section
    aria-label="Phone of the customer"
    class="flex min-h-0 flex-col bg-canvas p-4"
  >
    <div class="mb-2 flex items-center justify-between">
      <h2 class="text-[13px] font-semibold text-muted">Phone of the customer</h2>
      <button
        type="button"
        class="icon-btn -my-1"
        title="Clear the chat and the activity"
        aria-label="Clear the chat and the activity"
        :disabled="isRunning"
        @click="clearActivity"
      >
        <RotateCcw :size="16" />
      </button>
    </div>

    <div
      class="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-chat shadow-sm"
    >
      <header class="flex items-center gap-2.5 bg-bubble-in px-3.5 py-2">
        <img
          src="/logo.svg"
          alt=""
          class="size-8"
        />
        <div class="leading-tight">
          <p class="font-semibold">Your business</p>
          <p
            class="text-[12px]"
            :class="isTyping ? 'text-brand' : 'text-muted'"
          >
            {{ isTyping ? 'typing...' : 'Business account' }}
          </p>
        </div>
      </header>

      <div
        ref="chat"
        tabindex="0"
        role="log"
        aria-label="Chat"
        class="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5"
      >
        <p
          v-if="messages.length === 0 && !visibleDraft"
          class="m-auto max-w-56 text-center text-[13px] text-muted"
        >
          Write below as the customer to see the webhook that your server would get.
        </p>

        <article
          v-for="message in messages"
          :key="message.id"
          class="group flex max-w-[88%] flex-col"
          :class="message.from === 'customer' ? 'items-end self-end' : 'items-start self-start'"
        >
          <ChatBubble
            :bubble="message.bubble"
            :is-customer="message.from === 'customer'"
            :time="message.time"
            :quoted="message.quoted"
            @act="act($event, message)"
            @open-list="
              message.bubble.list &&
              (list = { content: message.bubble.list, messageId: message.id })
            "
          >
            <template #checks>
              <CheckCheck
                v-if="message.from === 'customer'"
                :size="14"
                :class="message.isRead ? 'text-[#1d8fd1]' : ''"
                :aria-label="message.isRead ? 'Read' : 'Delivered'"
              />
            </template>
          </ChatBubble>
          <div class="flex items-center gap-2 px-1 text-[12px]">
            <span
              v-if="message.businessReaction ?? message.customerReaction"
              class="-mt-1.5 rounded-full border bg-bubble-in px-1.5 py-0.5"
            >
              {{ message.businessReaction ?? message.customerReaction }}
            </span>
            <template v-if="message.from === 'business'">
              <button
                v-if="message.status === 'failed'"
                type="button"
                class="mt-0.5 font-semibold text-danger underline underline-offset-2"
                @click="showFailure(message.id)"
              >
                Failed. See the webhook
              </button>
              <span
                v-else
                class="mt-0.5 text-muted"
              >
                {{ statusLabels[message.status ?? ''] ?? message.status }}
              </span>
              <button
                type="button"
                class="grid size-6 place-items-center text-muted hover:text-ink"
                aria-label="React with a heart as the customer"
                title="React as the customer"
                @click="reactAsCustomer(message.id, '❤️')"
              >
                <Smile :size="15" />
              </button>
            </template>
          </div>
        </article>

        <article
          v-if="visibleDraft"
          class="flex max-w-[88%] flex-col items-start gap-1.5 self-start"
        >
          <ChatBubble
            :bubble="visibleDraft"
            is-draft
          />
          <span
            class="px-1 text-[12px]"
            :class="rejection ? 'font-semibold text-danger' : 'text-brand'"
          >
            {{ draftLabel }}
          </span>
        </article>
      </div>

      <p
        v-if="notice"
        role="status"
        class="bg-brand-soft px-3.5 py-2 text-[13px] wrap-anywhere"
      >
        {{ notice }}
      </p>

      <form
        class="flex gap-2 bg-bubble-in p-2"
        @submit.prevent="write"
      >
        <input
          v-model="text"
          aria-label="Message of the customer"
          placeholder="Write as the customer"
          autocomplete="off"
          class="control min-h-9 rounded-full border-line px-4"
        />
        <button
          type="submit"
          class="grid size-9 flex-none place-items-center rounded-full bg-brand text-brand-ink disabled:opacity-50"
          aria-label="Send as the customer"
          :disabled="text.trim() === ''"
        >
          <SendHorizontal :size="16" />
        </button>
      </form>

      <div
        v-if="list"
        class="absolute inset-0 flex flex-col justify-end bg-black/40"
        @click.self="list = undefined"
        @keydown.esc="list = undefined"
      >
        <div
          ref="sheet"
          tabindex="-1"
          role="dialog"
          :aria-label="list.content.button"
          class="max-h-[80%] overflow-y-auto rounded-t-2xl bg-bubble-in p-4 outline-none"
        >
          <div class="mb-2 flex items-center justify-between">
            <h3 class="text-base font-semibold">{{ list.content.button }}</h3>
            <button
              type="button"
              class="link text-[13px]"
              @click="list = undefined"
            >
              Close
            </button>
          </div>
          <div
            v-for="(section, index) in list.content.sections"
            :key="index"
            class="mt-2"
          >
            <p class="text-[13px] font-semibold text-chat-link">{{ section.title }}</p>
            <button
              v-for="(row, rowIndex) in section.rows"
              :key="rowIndex"
              type="button"
              class="block w-full border-b px-2 py-2 text-left last:border-0 hover:bg-ink/5"
              @click="chooseRow(row)"
            >
              <span class="block">{{ row.title }}</span>
              <span class="block text-[13px] text-muted">{{ row.description }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <p
      v-if="settings.isLive"
      class="mt-2 text-[12px] text-muted"
    >
      What you do here is simulated. The replies from the real phone go to your webhook.
    </p>
  </section>
</template>
