import { defineConfig } from 'vitepress'

import { getMarkdownPath, writeMarkdownDocs } from './llms'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  description: 'Typed client for the WhatsApp Cloud API',
  srcDir: './src',
  buildEnd: writeMarkdownDocs,
  transformHead: ({ page }) => [
    ['link', { rel: 'alternate', type: 'text/markdown', href: `/${getMarkdownPath(page)}` }]
  ],
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    logo: '/logo.svg',

    nav: [
      { text: 'Home', link: '/' },
      { text: 'Docs', link: '/getting-started' },
      { text: 'Playground', link: 'https://ws-cloud-api-playgorund.lexuil.com' }
    ],

    search: { provider: 'local' },

    sidebar: [
      {
        text: 'Introduction',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Configuration', link: '/config' },
          { text: 'Errors', link: '/errors' },
          { text: 'Validation', link: '/validation' },
          { text: 'Use with AI agents', link: '/agents' },
          { text: 'Migrate from 0.19', link: '/migration' }
        ]
      },
      {
        text: 'Messages',
        items: [
          { text: 'Send messages', link: '/messages/' },
          { text: 'Media', link: '/messages/media' },
          { text: 'Interactive messages', link: '/messages/interactive' },
          { text: 'Products', link: '/messages/products' },
          { text: 'Flow messages', link: '/messages/flows' },
          { text: 'Template messages', link: '/messages/templates' }
        ]
      },
      {
        text: 'Webhooks',
        items: [
          { text: 'Set up', link: '/webhooks/setup' },
          { text: 'Messages and statuses', link: '/webhooks/messages' },
          { text: 'Account events', link: '/webhooks/account' },
          { text: 'Subscriptions', link: '/webhooks/subscriptions' }
        ]
      },
      {
        text: 'Administration',
        items: [
          { text: 'Templates', link: '/templates/manage' },
          { text: 'Flows', link: '/flows/manage' },
          { text: 'Flow endpoint', link: '/flows/endpoint' },
          { text: 'Account', link: '/admin/account' },
          { text: 'Phone numbers', link: '/admin/phone-numbers' },
          { text: 'Profile, QR codes and blocked users', link: '/admin/profile' },
          { text: 'Tokens', link: '/admin/tokens' }
        ]
      }
    ],

    socialLinks: [{ icon: 'github', link: 'https://github.com/Lexuil/ws-cloud-api' }]
  },
  title: 'Ws Cloud API'
})
