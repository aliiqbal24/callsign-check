import jsQR from 'jsqr'
import { inspect } from './check.js'

export class AmbiguousImage extends Error {
  constructor(title, message) {
    super(message)
    this.title = title
  }
}

// jsQR returns one candidate. Remove its quadrilateral from the disposable
// canvas and rescan before accepting anything. This detects a second readable
// code, never certifies the absence of damaged, tiny or overlapping codes.
function scan(
  ctx,
  x = 0,
  y = 0,
  width = ctx.canvas.width,
  height = ctx.canvas.height,
) {
  const pixels = ctx.getImageData(x, y, width, height)
  return jsQR(pixels.data, width, height)
}

function multiple() {
  return new AmbiguousImage(
    'Multiple QR codes',
    'This image contains more than one readable QR. No address was taken from it.',
  )
}

// Two similar symbols can confuse a whole-page search. Only use the halves
// to diagnose a rejection. Never promote a partial scan to an address.
function diagnoseMiss(ctx) {
  const { width: w, height: h } = ctx.canvas
  const x = Math.floor(w / 2)
  const y = Math.floor(h / 2)
  if (
    (x && scan(ctx, 0, 0, x, h) && scan(ctx, x, 0, w - x, h)) ||
    (y && scan(ctx, 0, 0, w, y) && scan(ctx, 0, y, w, h - y))
  )
    throw multiple()
  throw new AmbiguousImage(
    'No readable QR',
    'No single readable code found. Ask for a new copy.',
  )
}

function rejectExtra(ctx, location) {
  const {
    topLeftCorner: a,
    topRightCorner: b,
    bottomRightCorner: c,
    bottomLeftCorner: d,
  } = location
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  for (const corner of [b, c, d]) ctx.lineTo(corner.x, corner.y)
  ctx.closePath()
  ctx.fill()
  if (scan(ctx)) throw multiple()
}

// Only the local sample images are bundled. User files never become URLs.
export function fixtureImage(inlinePNG) {
  const bytes = Uint8Array.from(atob(inlinePNG.split(',')[1]), (c) =>
    c.charCodeAt(0),
  )
  return new Blob([bytes], { type: 'image/png' })
}

export async function readAddress(file, cancelled) {
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 6000000)
    throw Error('Use a PNG or JPEG up to 6 MB.')
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  try {
    if (cancelled()) return
    if (image.width * image.height > 12000000)
      throw Error('Use an image up to 12 megapixels.')
    const scale = Math.min(1, 1800 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const decoded = scan(ctx)
    if (!decoded) diagnoseMiss(ctx)
    rejectExtra(ctx, decoded.location)
    if (inspect(decoded.data).status !== 'valid')
      throw Error('Use one QR containing a raw AnomaPay Pay Address.')
    return decoded.data
  } finally {
    image.close()
    canvas.width = canvas.height = 0
  }
}
