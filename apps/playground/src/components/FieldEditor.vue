<script setup lang="ts">
import { computed } from 'vue'

import { Plus, Trash2, Upload } from 'lucide-vue-next'

import type { Data } from '@/lib/data'
import type { Field, Lookup } from '@/operations/define'

import { asData, asList, asText, formatBytes, getPath, setPath } from '@/lib/data'

import JsonInput from './JsonInput.vue'

type ListField = Extract<Field, { kind: 'list' }>

const { fields, path, value } = defineProps<{
  fields: Field[]
  value: Data
  /** Makes the IDs of the controls unique. */
  path: string
}>()
const emit = defineEmits<{ update: [value: Data]; lookup: [kind: Lookup, key: string] }>()

const visibleFields = computed(() =>
  fields.filter((field) => field.when === undefined || getPath(value, field.when) !== undefined)
)

function read(field: Field): unknown {
  return getPath(value, field.key)
}

function change(field: Field, next: unknown): void {
  emit('update', setPath(value, field.key, next))
}

function changeText(field: Field, event: Event): void {
  const text = readEvent(event)
  change(field, text === '' && field.optional === true ? undefined : text)
}

function changeNumber(field: Field, event: Event): void {
  const text = readEvent(event)
  change(field, text === '' ? undefined : Number(text))
}

function readEvent({ target }: Event): string {
  return target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
    ? target.value
    : ''
}

function changeFile(field: Field, { target }: Event): void {
  const file = target instanceof HTMLInputElement ? target.files?.[0] : undefined
  if (file !== undefined) {
    change(field, file)
  }
}

function describeFile(field: Field): string {
  const file = read(field)
  return file instanceof File ? `${file.name} · ${formatBytes(file.size)}` : 'No file'
}

function toggleChoice(field: Field, option: string): void {
  const current = asList(read(field))
  const next = current.includes(option)
    ? current.filter((item) => item !== option)
    : [...current, option]
  change(field, next.length === 0 && field.optional === true ? undefined : next)
}

function changeItem(field: Field, index: number, next: unknown): void {
  change(field, asList(read(field)).with(index, next))
}

function removeItem(field: Field, index: number): void {
  const next = asList(read(field)).toSpliced(index, 1)
  change(field, next.length === 0 && field.optional === true ? undefined : next)
}

/** Copies the shape of the last item, with its own texts and IDs. */
function createItem(field: ListField, last: unknown, position: number): Data {
  let item = asData(last)
  for (const child of field.fields) {
    const current = getPath(item, child.key)
    if (child.kind === 'list' && current !== undefined) {
      item = setPath(item, child.key, [createItem(child, asList(current).at(0), 1)])
    } else if (child.key === 'id') {
      item = setPath(item, child.key, `${field.itemLabel}-${position}-${createSuffix()}`)
    } else if (child.kind === 'text' && child.optional === true) {
      item = setPath(item, child.key, undefined)
    } else if (child.key === 'title') {
      item = setPath(
        item,
        child.key,
        `${field.itemLabel[0].toUpperCase()}${field.itemLabel.slice(1)} ${position}`
      )
    }
  }
  return item
}

function createSuffix(): string {
  return Math.random().toString(36).slice(2, 5)
}

function addItem(field: Field): void {
  const items = asList(read(field))
  if (field.kind === 'list') {
    change(field, [...items, createItem(field, items.at(-1), items.length + 1)])
  } else {
    change(field, [...items, ''])
  }
}

function changeSource(field: Field, source: 'link' | 'id'): void {
  change(field, { ...withoutSource(asData(read(field))), [source]: '' })
}

function withoutSource(media: Data): Data {
  const { id: _id, link: _link, ...rest } = media
  return rest
}

function changeHeaderType(field: Field, event: Event): void {
  const type = readEvent(event)
  if (type === '') {
    change(field, undefined)
  } else {
    change(field, type === 'text' ? { text: '', type } : { [type]: { link: '' }, type })
  }
}

/** The fields of a header depend on its type. */
function getHeaderFields(field: Field): Field[] {
  const type = asText(asData(read(field))['type'])
  if (type === undefined) {
    return []
  }
  return type === 'text'
    ? [{ key: 'text', kind: 'text', label: 'Text of the header', max: 60 }]
    : [{ key: type, kind: 'media', label: 'File of the header' }]
}

function isFull(field: Field): boolean {
  const limit = field.kind === 'list' || field.kind === 'texts' ? field.maxItems : undefined
  return limit !== undefined && asList(read(field)).length >= limit
}

function getId(field: Field): string {
  return `${path}-${field.key.replaceAll('.', '-')}`
}

function getLength(field: Field): number {
  return (asText(read(field)) ?? '').length
}

const groupKinds = new Set<Field['kind']>(['choices', 'list', 'texts', 'media', 'header'])
</script>

<template>
  <div class="grid gap-4">
    <component
      :is="groupKinds.has(field.kind) ? 'fieldset' : 'div'"
      v-for="field in visibleFields"
      :key="field.key"
      class="min-w-0"
    >
      <!-- Switch -->
      <label
        v-if="field.kind === 'switch'"
        class="flex cursor-pointer items-start gap-2.5"
      >
        <input
          :id="getId(field)"
          type="checkbox"
          class="mt-0.5 size-4 accent-brand"
          :checked="read(field) === true"
          @change="
            change(field, read(field) === true ? (field.optional ? undefined : false) : true)
          "
        />
        <span>
          {{ field.label }}
          <span
            v-if="field.hint"
            class="block text-[13px] text-muted"
          >
            {{ field.hint }}
          </span>
        </span>
      </label>

      <template v-else>
        <component
          :is="groupKinds.has(field.kind) ? 'legend' : 'div'"
          class="mb-1.5 flex w-full items-baseline gap-2"
        >
          <label
            :for="groupKinds.has(field.kind) ? undefined : getId(field)"
            class="font-semibold"
          >
            {{ field.label }}
          </label>
          <span
            v-if="field.optional"
            class="text-[13px] text-muted"
          >
            optional
          </span>
          <span
            v-if="field.kind === 'text' && field.max"
            class="ml-auto text-[12px] tabular-nums"
            :class="getLength(field) > field.max ? 'font-semibold text-danger' : 'text-muted'"
          >
            {{ getLength(field) }} / {{ field.max }}
          </span>
        </component>

        <!-- Text -->
        <div
          v-if="field.kind === 'text'"
          class="flex gap-2"
        >
          <textarea
            v-if="field.multiline"
            :id="getId(field)"
            class="control resize-y"
            :class="{ 'control-mono': field.mono }"
            rows="3"
            :value="asText(read(field)) ?? ''"
            :aria-invalid="field.max !== undefined && getLength(field) > field.max"
            @input="changeText(field, $event)"
          />
          <input
            v-else
            :id="getId(field)"
            type="text"
            autocomplete="off"
            class="control"
            :class="{ 'control-mono': field.mono }"
            :placeholder="field.placeholder"
            :value="asText(read(field)) ?? ''"
            :aria-invalid="field.max !== undefined && getLength(field) > field.max"
            @input="changeText(field, $event)"
          />
          <button
            v-if="field.lookup"
            type="button"
            class="btn"
            :aria-label="`Choose: ${field.label}`"
            @click="emit('lookup', field.lookup, field.key)"
          >
            Choose
          </button>
        </div>

        <!-- Number -->
        <input
          v-else-if="field.kind === 'number'"
          :id="getId(field)"
          type="number"
          step="any"
          class="control"
          :value="read(field)"
          @input="changeNumber(field, $event)"
        />

        <!-- Select -->
        <select
          v-else-if="field.kind === 'select'"
          :id="getId(field)"
          class="control"
          :value="asText(read(field)) ?? ''"
          @change="changeText(field, $event)"
        >
          <option
            v-if="field.optional"
            value=""
          >
            Not set
          </option>
          <option
            v-for="option in field.options"
            :key="option"
          >
            {{ option }}
          </option>
        </select>

        <!-- Choices -->
        <div
          v-else-if="field.kind === 'choices'"
          class="flex flex-wrap gap-1.5"
        >
          <label
            v-for="option in field.options"
            :key="option"
            class="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 font-mono text-[12px] has-checked:border-brand has-checked:bg-brand-soft"
          >
            <input
              type="checkbox"
              class="accent-brand"
              :checked="asList(read(field)).includes(option)"
              @change="toggleChoice(field, option)"
            />
            {{ option }}
          </label>
        </div>

        <!-- File -->
        <div
          v-else-if="field.kind === 'file'"
          class="flex items-center gap-3"
        >
          <label
            class="btn cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <Upload :size="16" /> Choose a file
            <input
              :id="getId(field)"
              type="file"
              class="sr-only"
              @change="changeFile(field, $event)"
            />
          </label>
          <span class="truncate text-muted">{{ describeFile(field) }}</span>
        </div>

        <!-- Media -->
        <div
          v-else-if="field.kind === 'media'"
          class="flex gap-2"
        >
          <div class="segmented">
            <button
              v-for="source in ['link', 'id'] as const"
              :key="source"
              type="button"
              :aria-pressed="(asData(read(field))['id'] === undefined ? 'link' : 'id') === source"
              @click="changeSource(field, source)"
            >
              {{ source === 'link' ? 'Link' : 'ID' }}
            </button>
          </div>
          <input
            :id="getId(field)"
            type="text"
            autocomplete="off"
            class="control control-mono"
            :aria-label="asData(read(field))['id'] === undefined ? 'Link' : 'Media ID'"
            :placeholder="
              asData(read(field))['id'] === undefined
                ? 'https://example.com/photo.jpg'
                : 'From Media > Upload'
            "
            :value="asData(read(field))['id'] ?? asData(read(field))['link']"
            @input="
              change(field, {
                ...withoutSource(asData(read(field))),
                [asData(read(field))['id'] === undefined ? 'link' : 'id']: readEvent($event)
              })
            "
          />
        </div>

        <!-- Header of an interactive message -->
        <div
          v-else-if="field.kind === 'header'"
          class="grid gap-3"
        >
          <select
            :id="getId(field)"
            class="control"
            aria-label="Type of header"
            :value="asText(asData(read(field))['type']) ?? ''"
            @change="changeHeaderType(field, $event)"
          >
            <option value="">No header</option>
            <option value="text">Text</option>
            <option value="image">Image</option>
            <option value="video">Video</option>
            <option value="document">Document</option>
          </select>
          <FieldEditor
            v-if="read(field) !== undefined"
            :fields="getHeaderFields(field)"
            :value="asData(read(field))"
            :path="getId(field)"
            @update="change(field, $event)"
          />
        </div>

        <!-- JSON -->
        <JsonInput
          v-else-if="field.kind === 'json'"
          :id="getId(field)"
          :rows="field.rows"
          :value="read(field)"
          @update="change(field, $event)"
        />

        <!-- Texts and lists -->
        <div
          v-else
          class="grid gap-2"
        >
          <template
            v-for="(item, index) in asList(read(field))"
            :key="index"
          >
            <div
              v-if="field.kind === 'texts'"
              class="flex gap-1"
            >
              <input
                type="text"
                autocomplete="off"
                class="control control-mono"
                :aria-label="`${field.label}, ${index + 1}`"
                :value="item"
                @input="changeItem(field, index, readEvent($event))"
              />
              <button
                type="button"
                class="icon-btn self-center"
                :aria-label="`Remove ${field.itemLabel} ${index + 1}`"
                @click="removeItem(field, index)"
              >
                <Trash2 :size="16" />
              </button>
            </div>
            <div
              v-else
              role="group"
              :aria-label="`${field.itemLabel} ${index + 1}`"
              class="rounded-lg border bg-canvas p-3"
            >
              <div class="-mt-1 mb-1 flex items-center justify-between text-[13px] text-muted">
                <span class="first-letter:uppercase">{{ field.itemLabel }} {{ index + 1 }}</span>
                <button
                  type="button"
                  class="icon-btn -mr-1"
                  :aria-label="`Remove ${field.itemLabel} ${index + 1}`"
                  @click="removeItem(field, index)"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
              <FieldEditor
                :fields="field.fields"
                :value="asData(item)"
                :path="`${getId(field)}-${index}`"
                @update="changeItem(field, index, $event)"
              />
            </div>
          </template>
          <button
            type="button"
            class="btn justify-self-start border-dashed"
            :disabled="isFull(field)"
            @click="addItem(field)"
          >
            <Plus :size="16" />
            {{
              isFull(field)
                ? `The limit is ${asList(read(field)).length}`
                : `Add ${field.itemLabel}`
            }}
          </button>
        </div>

        <p
          v-if="field.hint"
          class="mt-1 text-[13px] text-muted"
        >
          {{ field.hint }}
        </p>
      </template>
    </component>
  </div>
</template>
