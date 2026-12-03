import { computed, ref } from 'vue'
import type { Ref, ComputedRef } from 'vue'

import { toast } from 'vue-sonner'
import { WhatsAppClient } from 'ws-cloud-api'

import type { Message } from '@/stores/messagesStore'

import { useConfigStore } from '@/stores/configStore'

export default function useSendMessages(): {
  sendingMessages: Ref<boolean>
  availableToSend: ComputedRef<boolean>
  sendMessages: (messages: Message[]) => Promise<void>
} {
  const config = useConfigStore()

  const sendingMessages = ref(false)

  const availableToSend = computed(
    () =>
      config.phoneNumberId === '' ||
      config.token === '' ||
      config.phoneNumberTo === '' ||
      sendingMessages.value
  )

  // oxlint-disable-next-line max-statements
  async function sendMessages(messages: Message[]): Promise<void> {
    if (sendingMessages.value) {
      return
    }

    sendingMessages.value = true
    const paymentToast = toast.loading('Sending messages...')

    const whatsapp = new WhatsAppClient({
      phoneNumberId: config.phoneNumberId,
      token: config.token
    })
    const to = config.phoneNumberTo

    for (const message of messages) {
      let result

      switch (message.type) {
        case 'text': {
          result = await whatsapp.messages.sendText({ previewUrl: true, text: message.text, to })
          break
        }
        case 'image': {
          result = await whatsapp.messages.sendImage({ media: { link: message.link }, to })
          await new Promise((resolve) => setTimeout(resolve, 1000))
          break
        }
        case 'video': {
          result = await whatsapp.messages.sendVideo({ media: { link: message.link }, to })
          await new Promise((resolve) => setTimeout(resolve, 3000))
          break
        }
        case 'file': {
          result = await whatsapp.messages.sendFile({ file: message.file, to })
          await new Promise((resolve) => setTimeout(resolve, 1000))
          break
        }
        case 'button': {
          result = await whatsapp.messages.sendButtons({
            buttons: message.buttons
              .filter((button) => button !== '')
              .map((button) => ({ id: button, title: button })),
            text: message.text,
            to
          })
          break
        }
        case 'list': {
          result = await whatsapp.messages.sendList({
            buttonText: message.buttonText,
            sections: [
              {
                rows: message.list
                  .filter((item) => item.title !== '')
                  .map(({ title, description }) => ({
                    description: description === '' ? undefined : description,
                    id: title,
                    title
                  })),
                title: message.buttonText
              }
            ],
            text: message.text,
            to
          })
          break
        }
      }

      if (result && result.isErr()) {
        toast.error(`Failed: ${result.error.message}`, { id: paymentToast })
        sendingMessages.value = false
        return
      }
    }

    toast.success('Messages sent!', { id: paymentToast })
    sendingMessages.value = false
  }

  return { availableToSend, sendMessages, sendingMessages }
}
