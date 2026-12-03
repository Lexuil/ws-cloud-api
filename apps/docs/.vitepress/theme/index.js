import { h } from 'vue'

import DefaultTheme from 'vitepress/theme'

import PageActions from './PageActions.vue'
// After the default theme, so that its colors do not replace these.
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, undefined, { 'doc-before': () => h(PageActions) })
}
