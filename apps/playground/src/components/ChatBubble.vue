<script setup lang="ts">
import type { Component } from 'vue'

import {
  Copy,
  ExternalLink,
  FilePen,
  List,
  MapPin,
  Phone,
  Reply,
  ShoppingBag,
  UserRound
} from 'lucide-vue-next'

import type { Action, Bubble } from '@/lib/bubble'

import ChatMedia from './ChatMedia.vue'
import RichText from './RichText.vue'

defineProps<{
  bubble: Bubble
  isCustomer?: boolean
  /** A draft cannot be used until it is sent. */
  isDraft?: boolean
  time?: string
  quoted?: string
}>()
const emit = defineEmits<{ act: [action: Action]; openList: [] }>()

const icons: Record<Action['icon'], Component> = {
  catalog: ShoppingBag,
  contact: UserRound,
  copy: Copy,
  flow: FilePen,
  link: ExternalLink,
  location: MapPin,
  phone: Phone,
  reply: Reply
}

function openLocation({ latitude, longitude }: NonNullable<Bubble['location']>): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
}
</script>

<template>
  <div
    class="w-fit max-w-full min-w-24 rounded-xl text-[14px] shadow-sm"
    :class="[
      isCustomer ? 'rounded-tr-sm bg-bubble-out' : 'rounded-tl-sm bg-bubble-in',
      { 'outline-2 outline-offset-2 outline-dashed outline-brand/70': isDraft }
    ]"
  >
    <div class="grid gap-1.5 p-1.5">
      <p
        v-if="quoted"
        class="line-clamp-2 rounded-md border-l-4 border-brand bg-ink/6 px-2 py-1 text-[13px] text-muted"
      >
        {{ quoted }}
      </p>
      <ChatMedia
        v-if="bubble.media"
        :media="bubble.media"
      />
      <div
        v-if="bubble.previewUrl"
        class="rounded-md bg-ink/6 px-2.5 py-2 text-[13px]"
      >
        <p class="truncate font-semibold">{{ bubble.previewUrl.split('/')[2] }}</p>
        <p class="text-muted">WhatsApp shows the preview of the page here</p>
      </div>
      <a
        v-if="bubble.location"
        :href="openLocation(bubble.location)"
        target="_blank"
        rel="noopener"
        class="block w-60 max-w-full"
      >
        <span class="grid h-24 place-items-center rounded-md bg-brand-soft text-brand">
          <MapPin :size="30" />
        </span>
        <span class="mt-1 block px-1 font-semibold">{{ bubble.location.name }}</span>
        <span class="block px-1 text-[13px] text-muted">
          {{
            bubble.location.address ?? `${bubble.location.latitude}, ${bubble.location.longitude}`
          }}
        </span>
      </a>
      <div
        v-for="contact in bubble.contacts"
        :key="contact.name"
        class="flex items-center gap-2.5 px-1 py-1"
      >
        <span class="grid size-9 flex-none place-items-center rounded-full bg-ink/10">
          <UserRound :size="18" />
        </span>
        <span class="min-w-0">
          <span class="block font-semibold">{{ contact.name }}</span>
          <span class="block truncate text-[13px] text-muted">
            {{ contact.details.join(' · ') }}
          </span>
        </span>
      </div>
      <div
        v-if="bubble.products"
        class="flex items-center gap-2.5 rounded-md bg-ink/6 p-2"
      >
        <span class="grid size-11 flex-none place-items-center rounded bg-brand-soft text-brand">
          <ShoppingBag :size="20" />
        </span>
        <span class="min-w-0 truncate font-mono text-[12px]">{{ bubble.products.join(', ') }}</span>
      </div>

      <div
        v-if="bubble.header || bubble.text || bubble.footer"
        class="grid gap-1 px-1.5"
      >
        <p
          v-if="bubble.header"
          class="font-semibold"
        >
          {{ bubble.header }}
        </p>
        <RichText
          v-if="bubble.text"
          :text="bubble.text"
        />
        <p
          v-if="bubble.footer"
          class="text-[13px] text-muted"
        >
          {{ bubble.footer }}
        </p>
      </div>
      <p
        v-if="bubble.note"
        class="px-1.5 text-[12px] text-muted italic"
      >
        {{ bubble.note }}
      </p>
      <p
        v-if="time"
        class="-mt-1 flex items-center justify-end gap-1 px-1 text-[11px] text-muted"
      >
        {{ time }} <slot name="checks" />
      </p>
    </div>

    <div
      v-if="bubble.cards"
      tabindex="0"
      role="group"
      aria-label="Cards"
      class="flex gap-2 overflow-x-auto p-1.5 pt-0"
    >
      <div
        v-for="(card, index) in bubble.cards"
        :key="index"
        class="flex w-44 flex-none flex-col overflow-hidden rounded-lg border"
      >
        <div class="grid flex-1 content-start gap-1.5 p-1.5">
          <ChatMedia
            v-if="card.media"
            :media="card.media"
          />
          <span
            v-if="card.product"
            class="grid h-24 place-items-center gap-1 rounded-md bg-brand-soft p-2 font-mono text-[12px] text-brand"
          >
            <ShoppingBag :size="22" /> {{ card.product }}
          </span>
          <RichText
            v-if="card.text"
            :text="card.text"
            class="text-[13px]"
          />
        </div>
        <button
          v-for="action in card.actions"
          :key="action.label"
          type="button"
          class="flex min-h-9 w-full items-center justify-center gap-1.5 border-t px-2 text-[13px] font-medium text-chat-link enabled:hover:bg-ink/5"
          :disabled="isDraft"
          @click="emit('act', action)"
        >
          <component
            :is="icons[action.icon]"
            :size="14"
          />
          {{ action.label }}
        </button>
      </div>
    </div>

    <button
      v-if="bubble.list"
      type="button"
      class="flex min-h-10 w-full items-center justify-center gap-2 border-t border-ink/10 px-3 font-medium text-chat-link enabled:hover:bg-ink/5"
      :disabled="isDraft"
      @click="emit('openList')"
    >
      <List :size="16" /> {{ bubble.list.button }}
    </button>
    <button
      v-for="(action, index) in bubble.actions"
      :key="index"
      type="button"
      class="flex min-h-10 w-full items-center justify-center gap-2 border-t border-ink/10 px-3 font-medium text-chat-link enabled:hover:bg-ink/5"
      :disabled="isDraft"
      @click="emit('act', action)"
    >
      <component
        :is="icons[action.icon]"
        :size="16"
      />
      {{ action.label }}
    </button>
  </div>
</template>
