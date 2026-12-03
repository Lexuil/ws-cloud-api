/** Replaces `node:crypto`, which does not exist in browsers. */
function unavailable(): never {
  throw new Error('Signatures cannot be verified in a browser')
}

export { unavailable as createHash, unavailable as createHmac, unavailable as timingSafeEqual }
