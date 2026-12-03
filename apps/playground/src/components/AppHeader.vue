<script setup lang="ts">
import { BookOpen, KeyRound, Menu, Moon, Sun } from 'lucide-vue-next'

import { connection, settings } from '@/state/connection'
import { isRunning } from '@/state/session'
import { isDark, toggleTheme } from '@/state/theme'

const emit = defineEmits<{ connect: []; menu: [] }>()

function goLive(): void {
  if (connection.token === '') {
    emit('connect')
  } else {
    settings.isLive = true
  }
}
</script>

<template>
  <header
    class="flex min-h-14 flex-none items-center gap-3 border-b bg-panel px-4"
    :class="{ 'border-b-2 border-live!': settings.isLive }"
  >
    <button
      type="button"
      class="icon-btn lg:hidden"
      aria-label="Open the list of operations"
      @click="emit('menu')"
    >
      <Menu :size="20" />
    </button>
    <a
      href="#/"
      class="flex items-center gap-2.5 font-semibold tracking-tight"
    >
      <img
        src="/logo.svg"
        alt=""
        class="size-7"
      />
      <span class="max-sm:sr-only">
        ws-cloud-api <span class="font-normal text-muted">playground</span>
      </span>
    </a>

    <div class="ml-auto flex items-center gap-2">
      <p
        class="mr-1 text-[13px] max-md:hidden"
        :class="settings.isLive ? 'font-semibold text-live' : 'text-muted'"
      >
        {{ settings.isLive ? 'Calls reach the real API' : 'Nothing is sent to Meta' }}
      </p>
      <div
        class="segmented"
        role="group"
        aria-label="Mode"
      >
        <button
          type="button"
          :aria-pressed="!settings.isLive"
          :disabled="isRunning"
          @click="settings.isLive = false"
        >
          Simulator
        </button>
        <button
          type="button"
          class="aria-pressed:bg-live-soft! aria-pressed:text-live!"
          :aria-pressed="settings.isLive"
          :disabled="isRunning"
          @click="goLive"
        >
          Live
        </button>
      </div>
      <button
        type="button"
        class="icon-btn"
        aria-label="Connection"
        title="Connection"
        @click="emit('connect')"
      >
        <KeyRound :size="18" />
      </button>
      <a
        href="https://ws-cloud-api.lexuil.com/"
        target="_blank"
        rel="noopener"
        class="icon-btn max-sm:hidden"
        aria-label="Documentation"
        title="Documentation"
      >
        <BookOpen :size="18" />
      </a>
      <button
        type="button"
        class="icon-btn"
        :aria-label="isDark ? 'Use the light theme' : 'Use the dark theme'"
        :title="isDark ? 'Use the light theme' : 'Use the dark theme'"
        @click="toggleTheme"
      >
        <Sun
          v-if="isDark"
          :size="18"
        />
        <Moon
          v-else
          :size="18"
        />
      </button>
    </div>
  </header>
</template>
