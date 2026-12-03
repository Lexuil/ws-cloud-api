<script setup lang="ts">
import { ref } from 'vue'

import 'vue-sonner/style.css'
import { Toaster } from 'vue-sonner'

import ApiTester from '@/components/ApiTester/ApiTester.vue'
import ChatView from '@/components/Chat/ChatView.vue'
import ConfigForm from '@/components/Controls/ConfigForm.vue'
import ControlsView from '@/components/Controls/ControlsView.vue'
import PageHeader from '@/components/Page/PageHeader.vue'
import { Button } from '@/components/ui/button'

const views = { api: 'API tester', chat: 'Chat' }
const view = ref<keyof typeof views>('chat')
</script>

<template>
  <!-- Components -->
  <Toaster />

  <!-- Page -->
  <PageHeader />
  <nav class="flex justify-center gap-3 mt-7">
    <Button
      v-for="(label, key) in views"
      :key="key"
      :variant="view === key ? 'default' : 'outline'"
      :aria-current="view === key ? 'page' : undefined"
      @click="view = key"
    >
      {{ label }}
    </Button>
  </nav>
  <main class="flex flex-wrap justify-center gap-5 w-full my-7">
    <template v-if="view === 'chat'">
      <ControlsView />
      <ChatView />
    </template>
    <template v-else>
      <ConfigForm class="self-start" />
      <ApiTester />
    </template>
  </main>
</template>

<style>
@font-face {
  font-family: 'Inter';
  src: url('@/assets/fonts/inter.ttf') format('truetype');
}

body {
  font-family: 'Inter', sans-serif;
}
</style>
