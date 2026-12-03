<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'

import AppHeader from '@/components/AppHeader.vue'
import ConnectionDialog from '@/components/ConnectionDialog.vue'
import EventsPanel from '@/components/EventsPanel.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import OperationNav from '@/components/OperationNav.vue'
import OperationPanel from '@/components/OperationPanel.vue'
import PhonePanel from '@/components/PhonePanel.vue'
import ResultPanel from '@/components/ResultPanel.vue'
import UnderTheHood from '@/components/UnderTheHood.vue'
import WebhookPanel from '@/components/WebhookPanel.vue'
import { getHeading } from '@/operations'
import { isWebhookPage, operation } from '@/state/session'

/** On small screens there is only room for one of them. */
type Pane = 'form' | 'side' | 'hood'

const MIN_HOOD = 160
const MIN_TOP = 220
const STEP = 24

const pane = ref<Pane>('form')
const isConnecting = ref(false)
const isMenuOpen = ref(false)
const isHoodOpen = ref(true)
const hoodHeight = ref(Math.round(window.innerHeight * 0.37))
const nav = useTemplateRef('nav')
const panel = useTemplateRef('panel')

const hasPhone = computed(
  () => operation.value.resource === 'messages' || operation.value.preview === 'template'
)
const sideLabel = computed(() => {
  if (isWebhookPage.value) {
    return 'Events'
  }
  return hasPhone.value ? 'Phone' : 'Result'
})
const panes = computed((): { id: Pane; label: string }[] => [
  { id: 'form', label: isWebhookPage.value ? 'Webhook' : 'Form' },
  { id: 'side', label: sideLabel.value },
  { id: 'hood', label: 'Under the hood' }
])

watch(
  [operation, isWebhookPage],
  () => {
    pane.value = 'form'
    const title = isWebhookPage.value ? 'Inspect a webhook' : getHeading(operation.value)
    document.title = `${title} · ws-cloud-api playground`
  },
  { immediate: true }
)

function resize(height: number): void {
  const limit = Math.max(MIN_HOOD, window.innerHeight - MIN_TOP)
  hoodHeight.value = Math.min(limit, Math.max(MIN_HOOD, height))
}

function drag(event: PointerEvent): void {
  const { currentTarget } = event
  if (currentTarget instanceof HTMLElement && currentTarget.hasPointerCapture(event.pointerId)) {
    resize(window.innerHeight - event.clientY)
  }
}

function startDrag(event: PointerEvent): void {
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.setPointerCapture(event.pointerId)
  }
}

function handleShortcut(event: KeyboardEvent): void {
  if (!(event.ctrlKey || event.metaKey) || document.querySelector('dialog[open]') !== null) {
    return
  }
  if (event.key === 'k') {
    event.preventDefault()
    nav.value?.focus()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    panel.value?.start()
  }
}

/** Shows what happened, instead of leaving the user in the form. */
function showResult(): void {
  pane.value = 'side'
}

onMounted(() => {
  window.addEventListener('keydown', handleShortcut)
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleShortcut)
})
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden">
    <AppHeader
      @connect="isConnecting = true"
      @menu="isMenuOpen = true"
    />

    <div
      role="group"
      aria-label="View"
      class="flex flex-none border-b bg-panel lg:hidden"
    >
      <button
        v-for="item in panes"
        :key="item.id"
        type="button"
        class="min-h-11 flex-1 border-b-2 border-transparent text-muted aria-pressed:border-brand aria-pressed:font-semibold aria-pressed:text-ink"
        :aria-pressed="pane === item.id"
        @click="pane = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="flex min-h-0 flex-1">
      <OperationNav
        ref="nav"
        class="w-60 flex-none border-r max-lg:hidden"
      />

      <main class="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          class="min-h-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_380px]"
          :class="pane === 'hood' ? 'max-lg:hidden' : 'max-lg:flex max-lg:flex-col'"
        >
          <WebhookPanel
            v-if="isWebhookPage"
            class="flex-1"
            :class="{ 'max-lg:hidden': pane !== 'form' }"
          />
          <OperationPanel
            v-else
            ref="panel"
            class="flex-1"
            :class="{ 'max-lg:hidden': pane !== 'form' }"
            @connect="isConnecting = true"
            @run="showResult"
          />
          <component
            :is="isWebhookPage ? EventsPanel : hasPhone ? PhonePanel : ResultPanel"
            class="flex-1 lg:border-l"
            :class="{ 'max-lg:hidden': pane !== 'side' }"
          />
        </div>

        <div
          v-if="isHoodOpen"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Height of the panel under the hood"
          :aria-valuenow="hoodHeight"
          :aria-valuemin="MIN_HOOD"
          tabindex="0"
          class="relative z-10 -my-1 h-2 flex-none cursor-row-resize touch-none hover:bg-brand/40 max-lg:hidden"
          @pointerdown="startDrag"
          @pointermove="drag"
          @keydown.up.prevent="resize(hoodHeight + STEP)"
          @keydown.down.prevent="resize(hoodHeight - STEP)"
        />
        <UnderTheHood
          v-model:open="isHoodOpen"
          class="max-lg:min-h-0 max-lg:flex-1 lg:h-(--hood-height) lg:flex-none"
          :class="{ 'max-lg:hidden': pane !== 'hood' }"
          :style="{ '--hood-height': isHoodOpen ? `${hoodHeight}px` : 'auto' }"
        />
      </main>
    </div>

    <ModalDialog
      v-if="isMenuOpen"
      title="Operations"
      @close="isMenuOpen = false"
    >
      <OperationNav
        class="-m-5 h-[70dvh]"
        @navigate="isMenuOpen = false"
      />
    </ModalDialog>
    <ConnectionDialog
      v-if="isConnecting"
      @close="isConnecting = false"
    />
  </div>
</template>
