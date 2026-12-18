/** Placeholder values. They come from the examples in Meta's documentation. */
const PHONE_NUMBER_ID = '106540352242922'
const BUSINESS_ACCOUNT_ID = '102290129340398'
const APP_ID = '670843887433847'
const USER_PHONE = '573001234567'
const USER_ID = 'US.13491208655302741918'
const CATALOG_ID = '194836987003835'
const FLOW_ID = '1534587230854321'
const MEDIA_ID = '1037543291543636'
const RECEIVED_MESSAGE_ID = 'wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA='

/** Meta downloads the files from here, so they must be public. */
const SITE = 'https://ws-cloud-api-playgorund.lexuil.com'
const IMAGE = `${SITE}/samples/coffee.png`
const IMAGE_2 = `${SITE}/samples/bakery.png`
const DOCUMENT = `${SITE}/samples/receipt.pdf`

/** Uses the local copy of the sample files, which also works before they are deployed. */
function toPreviewUrl(url: string): string {
  return url.startsWith(`${SITE}/samples/`) ? url.slice(SITE.length) : url
}

export {
  APP_ID,
  BUSINESS_ACCOUNT_ID,
  CATALOG_ID,
  DOCUMENT,
  FLOW_ID,
  IMAGE,
  IMAGE_2,
  MEDIA_ID,
  PHONE_NUMBER_ID,
  RECEIVED_MESSAGE_ID,
  toPreviewUrl,
  USER_ID,
  USER_PHONE
}
