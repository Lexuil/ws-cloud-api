import { ref, watchEffect } from 'vue'

const STORAGE_KEY = 'ws-cloud-api-theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

const saved = readSaved()
const isDark = ref(saved === null ? system.matches : saved === 'dark')

watchEffect(() => {
  document.documentElement.dataset['theme'] = isDark.value ? 'dark' : 'light'
})

function toggleTheme(): void {
  isDark.value = !isDark.value
  try {
    localStorage.setItem(STORAGE_KEY, isDark.value ? 'dark' : 'light')
  } catch {
    // The browser can block the storage.
  }
}

export { isDark, toggleTheme }
