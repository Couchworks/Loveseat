import cart from './images/cart.svg?no-inline'
import checkout from './images/checkout.svg?no-inline'
import discount from './images/discount.svg?no-inline'
import mobileCart from './images/mobileCart.svg?no-inline'
import receipt from './images/receipt.svg?no-inline'
import showcaseLog from './files/showcaseLog.txt?url'

// Imported, so they ship inside the site; `?no-inline` keeps them files, as an attachment link to a data: URL can't open.
const image = (url: string, size: number) => ({ url, size, contentType: 'image/svg+xml' })

export const sampleAssets = {
  cart: image(cart, 1009),
  checkout: image(checkout, 1013),
  discount: image(discount, 1018),
  mobileCart: image(mobileCart, 1020),
  receipt: image(receipt, 1012),
  showcaseLog: { url: showcaseLog, size: 283, contentType: 'text/plain' },
}

/** An asset's URL on the Preview's own origin, for fields the app checks are absolute URLs. */
export const onSite = (url: string) => new URL(url, siteOrigin()).href

export const siteOrigin = () => globalThis.location?.origin ?? 'http://localhost'
