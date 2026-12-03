---
description: Send, upload and download images, videos, audios, documents and stickers
outline: deep
---

# Media

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media)

`media` accepts a public URL that Meta downloads (`link`), or the ID of a file that you uploaded (`id`).

## Image, video and document

```ts
await whatsapp.messages.sendImage({
  to: '573001234567',
  media: { link: 'https://example.com/photo.jpg' },
  caption: 'Our store'
})

await whatsapp.messages.sendVideo({
  to: '573001234567',
  media: { link: 'https://example.com/video.mp4' }
})

await whatsapp.messages.sendDocument({
  to: '573001234567',
  media: { link: 'https://example.com/invoice.pdf' },
  filename: 'invoice.pdf'
})
```

| Image                             | Video                             | Document                                |
| --------------------------------- | --------------------------------- | --------------------------------------- |
| ![Image message](./img/image.png) | ![Video message](./img/video.png) | ![Document message](./img/document.png) |

## Audio

```ts
await whatsapp.messages.sendAudio({
  to: '573001234567',
  media: { link: 'https://example.com/audio.ogg' },
  voice: true
})
```

![Audio message](./img/audio.png)

`voice` sends it as a voice message. The file must be OGG with the Opus codec.

## Sticker

```ts
await whatsapp.messages.sendSticker({
  to: '573001234567',
  media: { link: 'https://example.com/sticker.webp' }
})
```

## A file of your own

`sendFile` uploads a `Blob` and sends it. Its MIME type decides whether it is an image, a video, an audio or a document:

```ts
import { openAsBlob } from 'node:fs'

await whatsapp.messages.sendFile({
  to: '573001234567',
  file: await openAsBlob('invoice.pdf', { type: 'application/pdf' }),
  filename: 'invoice.pdf',
  caption: 'Your invoice'
})
```

To send the same file to many users, upload it once. It is available for 30 days:

```ts
const upload = await whatsapp.media.upload({ file, filename: 'photo.jpg' })

if (upload.isOk()) {
  for (const to of recipients) {
    await whatsapp.messages.sendImage({ to, media: { id: upload.value.mediaId } })
  }
}
```

## Download a file

The [webhooks](../webhooks/messages) have the ID of the files that users send, which are available for 7 days:

```ts
const download = await whatsapp.media.download('MEDIA_ID')

if (download.isOk()) {
  const { file, mimeType } = download.value
  console.log(mimeType, file.size)
}
```

`media.get` returns only the details and a URL that lasts 5 minutes and needs the access token. `media.delete` deletes the file from Meta.

## Supported files

| Type     | Formats                                        | Maximum size               |
| -------- | ---------------------------------------------- | -------------------------- |
| Image    | JPEG, PNG and static WebP                      | 5 MB                       |
| Video    | MP4 and 3GP, with H.264 video and AAC audio    | 16 MB                      |
| Audio    | AAC, AMR, MP3, M4A and OGG with the Opus codec | 16 MB                      |
| Document | TXT, PDF, DOC, DOCX, XLS, XLSX, PPT and PPTX   | 100 MB                     |
| Sticker  | WebP                                           | 100 KB, or 500 KB animated |

Check [the current list](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media#supported-media-types) if Meta rejects a file. The library does not check the format, so new ones work without an update.
