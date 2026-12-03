<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { FlaskConical } from 'lucide-vue-next'
import { WhatsAppClient } from 'ws-cloud-api'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useConfigStore } from '@/stores/configStore'
import { groups } from '@/utils/operations'

const config = useConfigStore()

const operations = groups.flatMap((group) => group.operations)
const name = ref('phoneNumbers.get')
const input = ref('')
const file = ref<File>()
const isRunning = ref(false)
const isConfirming = ref(false)
const output = ref<{ title: string; isError: boolean; text: string }>()

const operation = computed(
  () => operations.find((item) => item.name === name.value) ?? operations[0]
)

/** What is missing to run the operation. */
const missing = computed(() => {
  if (config.token === '') {
    return 'Write the token.'
  }
  if (operation.value.needsRecipient && config.phoneNumberTo === '') {
    return 'Write the phone number to test.'
  }
  return operation.value.needsFile && file.value === undefined ? 'Choose a file.' : undefined
})

watch(
  operation,
  ({ example }) => {
    input.value = example === undefined ? '' : JSON.stringify(example, undefined, 2)
    file.value = undefined
    isConfirming.value = false
    output.value = undefined
  },
  { immediate: true }
)

function selectFile(event: Event): void {
  file.value = event.target instanceof HTMLInputElement ? event.target.files?.[0] : undefined
}

function show(title: string, isError: boolean, value: unknown): void {
  output.value = { isError, text: JSON.stringify(value, undefined, 2) ?? '', title }
}

async function run(): Promise<void> {
  const current = operation.value
  if (current.risk === 'danger' && !isConfirming.value) {
    isConfirming.value = true
    return
  }
  isConfirming.value = false

  let parsedInput: unknown
  try {
    parsedInput = current.example === undefined ? undefined : JSON.parse(input.value)
  } catch {
    show('The input is not valid JSON', true, undefined)
    return
  }

  let response = ''
  const client = new WhatsAppClient({
    businessAccountId: config.businessAccountId,
    onResponse: ({ durationMs, status }) => {
      response = `HTTP ${status ?? 'without response'}, ${durationMs} ms`
    },
    phoneNumberId: config.phoneNumberId,
    token: config.token
  })

  isRunning.value = true
  try {
    const result = await current.run({
      client,
      file: file.value ?? new File([], ''),
      input: parsedInput,
      to: config.phoneNumberTo
    })
    if (result.isErr()) {
      show(`${current.name} failed. ${response}`, true, result.error)
    } else {
      show(`${current.name} worked. ${response}`, false, result.value)
    }
  } catch (error: unknown) {
    // The input can have any shape, so the library can receive something other than its types.
    show(`${current.name} cannot use this input`, true, String(error))
  } finally {
    isRunning.value = false
  }
}
</script>

<template>
  <Card class="w-full sm:w-160 max-w-full self-start">
    <CardHeader>
      <CardTitle class="flex items-center">
        <FlaskConical class="inline w-5 h-5 mr-2" /> API tester
      </CardTitle>
      <CardDescription>
        Calls the real API with your configuration. Use a test account.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <form
        class="flex flex-col gap-4"
        @submit.prevent="run"
      >
        <div class="grid gap-1.5">
          <Label for="operation">Operation</Label>
          <select
            id="operation"
            v-model="name"
            :disabled="isRunning"
            class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <optgroup
              v-for="group in groups"
              :key="group.name"
              :label="group.name"
            >
              <option
                v-for="item in group.operations"
                :key="item.name"
                :value="item.name"
              >
                {{ item.name }}{{ item.risk === 'read' ? '' : ` (${item.risk})` }}
              </option>
            </optgroup>
          </select>
          <p
            v-if="operation.note"
            class="text-sm"
            :class="operation.risk === 'danger' ? 'text-destructive' : 'text-muted-foreground'"
          >
            {{ operation.note }}
          </p>
        </div>

        <div
          v-if="operation.example"
          class="grid gap-1.5"
        >
          <Label for="input">Input (JSON)</Label>
          <Textarea
            id="input"
            v-model="input"
            class="min-h-48 font-mono"
            spellcheck="false"
          />
        </div>

        <div
          v-if="operation.needsFile"
          class="grid gap-1.5"
        >
          <Label for="file">File</Label>
          <input
            id="file"
            type="file"
            class="text-sm"
            @change="selectFile"
          />
        </div>

        <div class="flex items-center gap-3">
          <Button
            type="submit"
            :disabled="isRunning || missing !== undefined"
            :variant="operation.risk === 'danger' ? 'destructive' : 'default'"
          >
            <template v-if="isRunning">Running...</template>
            <template v-else-if="isConfirming">Yes, run {{ operation.name }}</template>
            <template v-else>Run</template>
          </Button>
          <Button
            v-if="isConfirming"
            type="button"
            variant="outline"
            @click="isConfirming = false"
          >
            Cancel
          </Button>
          <p
            v-if="missing"
            class="text-sm text-muted-foreground"
          >
            {{ missing }}
          </p>
        </div>
      </form>

      <section
        v-if="output"
        aria-live="polite"
        class="mt-6 grid gap-1.5"
      >
        <h2
          class="text-sm font-medium"
          :class="{ 'text-destructive': output.isError }"
        >
          {{ output.title }}
        </h2>
        <pre
          v-if="output.text"
          class="max-h-96 overflow-auto rounded-md border p-3 text-xs"
          >{{ output.text }}</pre>
      </section>
    </CardContent>
  </Card>
</template>
