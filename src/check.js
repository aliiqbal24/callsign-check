import {
  decodePayAddress,
  encodePayAddress,
  isValidPayAddress,
} from '@anomaorg/anoma-app-sdk'

const invalid = (message) => ({ status: 'invalid', message })
export function inspect(raw) {
  if (typeof raw !== 'string' || !raw.trim())
    return { status: 'empty', message: 'Waiting for input' }
  const v = raw.trim()
  if (/^0x[\da-f]{40}$/i.test(v))
    return invalid(
      "That's a public EVM address. Ask for an AnomaPay Pay Address.",
    )
  if (/^(https?:|ethereum:|anomapay:)/i.test(v))
    return invalid('Links are blocked. Ask for the raw Pay Address.')
  if (v.length > 200 || v.length < 135)
    return invalid('Length looks wrong. Use the complete Pay Address.')
  if (!/^[a-zA-Z0-9_-]+$/.test(v))
    return invalid('Unexpected characters. Copy the original again.')
  try {
    if (!isValidPayAddress(v))
      return invalid(
        'Format not recognized by the Anoma App SDK 2.0.1. Check the source and address version.',
      )
    const keys = decodePayAddress(v)
    if (encodePayAddress(keys) !== v)
      return invalid('Unexpected format. Copy the original again.')
    return { status: 'valid', value: v, message: 'SDK format check passed' }
  } catch {
    return invalid('SDK format check failed. Ask for a fresh copy.')
  }
}
export function compare(first, second) {
  const pair = [inspect(first), inspect(second)]
  const ok = pair.filter((x) => x.status === 'valid').length
  let state = ok ? 'partial' : 'empty'
  if (pair.some((x) => x.status === 'invalid')) state = 'invalid'
  if (ok === 2) state = pair[0].value === pair[1].value ? 'same' : 'different'
  return { state, pair }
}
// Format-only teaching fixtures. These bytes are not generated from a wallet.
export function sample(kind = 0) {
  const block = (n) =>
    Uint8Array.from({ length: 33 }, (_, i) => (i ? ((17 + i) * n) % 256 : 3))
  return encodePayAddress({
    authorityPublicKey: block(11),
    discoveryPublicKey: block(12),
    encryptionPublicKey: block(kind === 1 ? 16 : 14),
    nullifierKeyCommitment: block(17).slice(1),
  })
}
