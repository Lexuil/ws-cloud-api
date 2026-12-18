import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { WhatsAppClient } from 'ws-cloud-api'

import { runCase } from './run'

const assetsDir = path.join(import.meta.dirname, 'assets')
const { media } = WhatsAppClient.fromEnv()

await runCase({
  'upload-and-download': async () => {
    const file = new Blob([await readFile(path.join(assetsDir, 'kirby.jpg'))], {
      type: 'image/jpeg'
    })
    const uploaded = await media.upload({ file, filename: 'kirby.jpg' })
    if (uploaded.isErr()) {
      return uploaded
    }

    const downloaded = await media.download(uploaded.value.mediaId)
    if (downloaded.isOk()) {
      const content = await downloaded.value.file.arrayBuffer()
      await writeFile(path.join(assetsDir, 'kirby2.jpg'), Buffer.from(content))
    }
    return downloaded
  }
})
