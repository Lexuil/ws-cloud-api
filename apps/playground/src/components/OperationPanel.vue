<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { BookOpen, Play, SendHorizontal, TriangleAlert } from 'lucide-vue-next'

import type { Lookup } from '@/operations/define'
import type { LookupItem } from '@/state/session'

import { asData, isData, setPath } from '@/lib/data'
import { failures } from '@/lib/simulator'
import { createMessageComponents } from '@/lib/templates'
import { getHeading } from '@/operations'
import { IMAGE } from '@/operations/samples'
import { connection, settings } from '@/state/connection'
import { blocker, draft, failure, input, isRunning, operation, run, target } from '@/state/session'

import FieldEditor from './FieldEditor.vue'
import JsonInput from './JsonInput.vue'
import LookupDialog from './LookupDialog.vue'
import ModalDialog from './ModalDialog.vue'
import TargetEditor from './TargetEditor.vue'

const emit = defineEmits<{ connect: []; run: [] }>()

const isJson = ref(false)
const isConfirming = ref(false)
/** Creates the JSON editor again, because its text can be broken while the input is the same. */
const exampleUses = ref(0)

function useExample(value: typeof input.value): void {
  input.value = value
  exampleUses.value += 1
}
const lookup = ref<{ kind: Lookup; key: string }>()

const hasFile = computed(() => operation.value.fields.some((field) => field.kind === 'file'))
const isMessage = computed(() => operation.value.target !== undefined)
const availableFailures = computed(() =>
  failures.filter(({ kinds }) => {
    const kind = operation.value.id.endsWith('Template') ? 'template' : 'message'
    return kinds === undefined || (isMessage.value && kinds.includes(kind))
  })
)
const activeExample = computed(() => {
  const current = JSON.stringify(input.value)
  return operation.value.examples.find((example) => JSON.stringify(example.input) === current)?.name
})
const issues = computed(() => {
  const error = draft.value?.invalid
  return error?.code === 'VALIDATION_ERROR' ? error.issues : []
})
const runLabel = computed(() => {
  if (isRunning.value) {
    return isMessage.value ? 'Sending...' : 'Running...'
  }
  if (!isMessage.value) {
    return 'Run'
  }
  const recipient = target.isUserId && operation.value.target !== 'phone' ? 'user' : target.phone
  return settings.isLive && recipient !== '' ? `Send to ${recipient}` : 'Send'
})

watch(operation, () => {
  isJson.value = false
  lookup.value = undefined
})

function getIssuePath(path: readonly unknown[] | undefined): string {
  return (path ?? []).map((key) => String(isData(key) ? key['key'] : key)).join('.')
}

function start(): void {
  if (isRunning.value || blocker.value !== undefined) {
    return
  }
  if (settings.isLive && operation.value.risk === 'danger' && !isConfirming.value) {
    isConfirming.value = true
    return
  }
  isConfirming.value = false
  emit('run')
  void run()
}

function choose({ item, value }: LookupItem): void {
  let next = setPath(input.value, lookup.value?.key ?? '', value)
  const hasLanguage = operation.value.fields.some((field) => field.key === 'language')
  if (lookup.value?.kind === 'templates' && hasLanguage) {
    next = { ...next, language: item['language'] }
  }
  if (operation.value.id === 'messages.sendTemplate') {
    const components = createMessageComponents(item, IMAGE)
    next = setPath(next, 'components', components.length === 0 ? undefined : components)
  }
  input.value = next
  lookup.value = undefined
}

defineExpose({ start })
</script>

<template>
  <section
    class="flex min-h-0 min-w-0 flex-col bg-panel"
    :aria-label="operation.title"
  >
    <form
      class="flex min-h-0 flex-1 flex-col"
      @submit.prevent="start"
    >
      <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div class="mx-auto grid max-w-2xl gap-5">
          <header>
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 class="text-[22px] leading-tight font-semibold tracking-tight">
                {{ getHeading(operation) }}
              </h1>
              <code class="font-mono text-[12.5px] text-brand">{{ operation.id }}()</code>
              <a
                :href="operation.docs"
                target="_blank"
                rel="noopener"
                class="ml-auto inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink hover:underline"
              >
                <BookOpen :size="14" /> Meta docs
              </a>
            </div>
            <p class="mt-1 text-muted">{{ operation.summary }}</p>
            <p
              v-if="operation.note"
              class="mt-3 flex gap-2 rounded-lg px-3 py-2 text-[13px]"
              :class="
                operation.risk === 'danger' ? 'bg-danger-soft text-danger' : 'bg-sunken text-muted'
              "
            >
              <TriangleAlert
                :size="16"
                class="mt-0.5 flex-none"
              />
              {{ operation.note }}
            </p>
          </header>

          <div
            v-if="operation.examples.length > 0"
            class="flex flex-wrap items-center justify-between gap-3"
          >
            <div
              role="group"
              aria-label="Examples"
              class="flex flex-wrap items-center gap-1.5"
            >
              <span class="mr-1 text-[13px] text-muted">Start from</span>
              <button
                v-for="example in operation.examples"
                :key="example.name"
                type="button"
                class="min-h-8 rounded-full border px-3 text-[13px] hover:bg-sunken aria-pressed:border-brand aria-pressed:bg-brand-soft"
                :aria-pressed="activeExample === example.name"
                @click="useExample(example.input)"
              >
                {{ example.name }}
              </button>
            </div>
            <div
              v-if="!hasFile"
              class="segmented"
              role="group"
              aria-label="Editor"
            >
              <button
                type="button"
                :aria-pressed="!isJson"
                @click="isJson = false"
              >
                Form
              </button>
              <button
                type="button"
                :aria-pressed="isJson"
                @click="isJson = true"
              >
                JSON
              </button>
            </div>
          </div>

          <TargetEditor v-if="operation.target" />

          <JsonInput
            v-if="isJson"
            id="input-json"
            :key="exampleUses"
            :rows="18"
            :value="input"
            @update="input = asData($event)"
          />
          <FieldEditor
            v-else-if="operation.fields.length > 0"
            :key="operation.id"
            :fields="operation.fields"
            :value="input"
            :path="operation.id.replace('.', '-')"
            @update="input = $event"
            @lookup="(kind, key) => (lookup = { key, kind })"
          />
          <p
            v-if="operation.fields.length === 0"
            class="rounded-lg border border-dashed p-4 text-muted"
          >
            This method has no parameters. Run it to see the result.
          </p>

          <div
            v-if="issues.length > 0"
            role="status"
            class="rounded-lg bg-danger-soft px-4 py-3 text-danger"
          >
            <p class="font-semibold">The schemas reject this, so nothing would be sent</p>
            <ul class="mt-1 grid gap-1 text-[13px]">
              <li
                v-for="(issue, index) in issues"
                :key="index"
              >
                <code
                  v-if="issue.path?.length"
                  class="font-mono text-[12px] font-semibold"
                  >{{ getIssuePath(issue.path) }}</code
                >
                {{ issue.message }}
              </li>
            </ul>
          </div>
        </div>
      </div>

      <footer class="border-t px-6 py-3">
        <div class="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="submit"
            class="btn"
            :class="settings.isLive && operation.risk === 'danger' ? 'btn-danger' : 'btn-primary'"
            :disabled="isRunning || blocker !== undefined"
            title="Ctrl + Enter"
          >
            <SendHorizontal
              v-if="isMessage"
              :size="16"
            />
            <Play
              v-else
              :size="16"
            />
            {{ runLabel }}
          </button>

          <p
            v-if="blocker"
            class="min-w-0 flex-1 text-[13px] text-live"
          >
            {{ blocker.message }}
            <button
              v-if="blocker.isConnection"
              type="button"
              class="link"
              @click="emit('connect')"
            >
              Open the connection
            </button>
          </p>
          <template v-else>
            <label
              v-if="!settings.isLive"
              class="flex min-w-0 items-center gap-2 text-[13px] text-muted"
            >
              Simulate
              <select
                v-model="failure"
                class="control min-h-8 w-auto max-w-64 truncate py-1 text-[13px]"
              >
                <option
                  v-for="item in availableFailures"
                  :key="item.id"
                  :value="item.id"
                >
                  {{ item.label }}
                </option>
              </select>
            </label>
            <label
              class="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-muted"
              title="Uses the schemas of ws-cloud-api/arktype before calling Meta"
            >
              <input
                v-model="settings.isValidated"
                type="checkbox"
                class="size-4 accent-brand"
              />
              Validate first
            </label>
          </template>
        </div>
      </footer>
    </form>

    <LookupDialog
      v-if="lookup"
      :kind="lookup.kind"
      @close="lookup = undefined"
      @choose="choose"
    />

    <ModalDialog
      v-if="isConfirming"
      :title="`${getHeading(operation)}. Are you sure?`"
      @close="isConfirming = false"
    >
      <p>{{ operation.note }}</p>
      <p class="mt-2 text-muted">
        This calls the real API
        <template v-if="connection.phoneNumberId">
          with the phone number ID
          <code class="font-mono text-[13px]">{{ connection.phoneNumberId }}</code></template
        >.
      </p>
      <div class="mt-5 flex justify-end gap-2">
        <button
          type="button"
          class="btn"
          autofocus
          @click="isConfirming = false"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-danger"
          @click="start"
        >
          {{ operation.title }}
        </button>
      </div>
    </ModalDialog>
  </section>
</template>
