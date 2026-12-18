<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import { Search, Webhook } from 'lucide-vue-next'

import { groups } from '@/operations'
import { isWebhookPage, operation, WEBHOOK_PAGE } from '@/state/session'

const emit = defineEmits<{ navigate: [] }>()

const query = ref('')
const search = useTemplateRef('search')
const nav = useTemplateRef('nav')

const results = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return groups
    .map(({ name, operations }) => ({
      name,
      operations: operations.filter(({ id, summary, title }) => {
        const text = `${name} ${id} ${title} ${summary}`.toLowerCase()
        return words.every((word) => text.includes(word))
      })
    }))
    .filter(({ operations }) => operations.length > 0)
})

function openFirst(): void {
  const first = results.value.at(0)?.operations.at(0)
  if (query.value !== '' && first !== undefined) {
    location.hash = `#/${first.id}`
    query.value = ''
    emit('navigate')
  }
}

watch(
  operation,
  async () => {
    await nextTick()
    nav.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  },
  { immediate: true }
)

defineExpose({
  focus: () => {
    search.value?.focus()
    search.value?.select()
  }
})
</script>

<template>
  <nav
    ref="nav"
    aria-label="Operations"
    class="flex min-h-0 flex-col bg-canvas"
  >
    <form
      role="search"
      class="relative flex-none p-3"
      @submit.prevent="openFirst"
    >
      <Search
        :size="16"
        class="pointer-events-none absolute top-1/2 left-6 -translate-y-1/2 text-muted"
      />
      <input
        ref="search"
        v-model="query"
        type="search"
        aria-label="Search the operations"
        placeholder="Search"
        class="control pr-16 pl-9"
        @keydown.esc="query = ''"
      />
      <kbd
        v-if="query === ''"
        class="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 rounded border px-1.5 font-sans text-[11px] text-muted max-lg:hidden"
      >
        Ctrl K
      </kbd>
    </form>

    <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
      <a
        v-if="query === ''"
        :href="`#/${WEBHOOK_PAGE}`"
        class="mb-3 flex min-h-9 items-center gap-2 rounded-md border bg-panel px-2.5 font-medium hover:border-control"
        :class="{ 'border-brand! bg-brand-soft': isWebhookPage }"
        :aria-current="isWebhookPage ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <Webhook
          :size="16"
          class="text-brand"
        />
        Inspect a webhook
      </a>

      <section
        v-for="group in results"
        :key="group.name"
        class="mb-3"
      >
        <h2 class="px-2.5 pb-0.5 text-[12px] font-semibold text-muted">{{ group.name }}</h2>
        <ul>
          <li
            v-for="item in group.operations"
            :key="item.id"
          >
            <a
              :href="`#/${item.id}`"
              class="flex min-h-8 items-center justify-between gap-2 rounded-md px-2.5 hover:bg-sunken aria-[current=page]:bg-brand-soft aria-[current=page]:font-semibold"
              :aria-current="!isWebhookPage && item === operation ? 'page' : undefined"
              @click="emit('navigate')"
            >
              {{ item.title }}
              <span
                v-if="item.risk === 'danger'"
                class="size-1.5 rounded-full bg-danger"
                role="img"
                aria-label="Hard to undo"
                title="Hard to undo"
              />
            </a>
          </li>
        </ul>
      </section>
      <p
        v-if="results.length === 0"
        class="px-2.5 text-muted"
      >
        Nothing matches "{{ query }}".
      </p>
    </div>
  </nav>
</template>
