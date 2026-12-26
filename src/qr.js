import jsQR from 'jsqr'
import { inspect } from './check.js'

// Only the local sample image is bundled. User files never become URLs.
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
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const decoded = jsQR(pixels.data, pixels.width, pixels.height)
    if (!decoded) throw Error('No QR detected. Crop the image to one code.')
    if (inspect(decoded.data).status !== 'valid')
      throw Error('Use one QR containing a raw AnomaPay Pay Address.')
    return decoded.data
  } finally {
    image.close()
    canvas.width = canvas.height = 0
  }
}
