import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'

import { runCase } from './run'

const to = process.env.PHONE_NUMBER_RECIPIENT ?? ''
const { messages } = WhatsAppClient.fromEnv({ schemas })

await runCase({
  audio: async () =>
    messages.sendAudio({
      media: { link: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
      to
    }),
  buttons: async () =>
    messages.sendButtons({
      buttons: [
        { id: '1', title: 'Button 1' },
        { id: '2', title: 'Button 2' }
      ],
      text: 'Test buttons',
      to
    }),
  contacts: async () =>
    messages.sendContacts({
      contacts: [
        {
          name: { first_name: 'Test', formatted_name: 'Test 1' },
          phones: [{ phone: '+57123456789', type: 'Mobile' }]
        }
      ],
      to
    }),
  'cta-url': async () =>
    messages.sendCtaUrl({
      buttonText: 'Open',
      text: 'Test button with a URL',
      to,
      url: 'https://www.google.com'
    }),
  document: async () =>
    messages.sendDocument({
      caption: 'Test document',
      filename: 'dummy.pdf',
      media: { link: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf' },
      to
    }),
  file: async () =>
    messages.sendFile({
      caption: 'Test file',
      file: new Blob([await readFile(path.join(import.meta.dirname, 'assets/kirby.jpg'))], {
        type: 'image/jpeg'
      }),
      to
    }),
  flow: async () =>
    messages.sendFlow({
      action: 'navigate',
      buttonText: 'View flow',
      flowId: process.env.FLOW_MESSAGE_ID ?? '',
      flowToken: 'token',
      mode: 'draft',
      screen: process.env.FLOW_MESSAGE_DEFAULT_SCREEN,
      text: 'Test flow message',
      to
    }),
  image: async () =>
    messages.sendImage({
      caption: 'Test image',
      media: {
        link: 'https://www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png'
      },
      to
    }),
  list: async () =>
    messages.sendList({
      buttonText: 'List button',
      sections: [
        { rows: [{ description: 'Description 1', id: '1', title: 'Row 1' }], title: 'Section 1' },
        { rows: [{ description: 'Description 2', id: '2', title: 'Row 2' }], title: 'Section 2' }
      ],
      text: 'Test list',
      to
    }),
  /** Needs the ID of a received message as the second argument. */
  read: async () => messages.markAsRead(process.argv.at(3) ?? ''),
  text: async () => messages.sendText({ text: 'Test message from the library', to }),
  /** Needs the ID of a received message as the second argument. */
  typing: async () => messages.sendTypingIndicator(process.argv.at(3) ?? ''),
  video: async () =>
    messages.sendVideo({
      media: {
        link: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
      },
      to
    })
})
