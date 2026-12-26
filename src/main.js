import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './screen.css'
import { compare, sample } from './check.js'
import { fixtureImage, readAddress } from './qr.js'
import mayaQR from '../fixtures/other.png?inline'

const $ = (id) => document.getElementById(id)
const data = ['', '']
const versions = [0, 0]
const reading = [false, false]
const help = [
  'Use the address you were asked to pay.',
  'Get this copy through a different channel.',
]
const statuses = {
  empty: [
    'Ready to compare',
    'Enter the request and a second copy from a trusted channel. Neither address leaves this device.',
  ],
  partial: [
    'One address ready',
    'Add the other copy to complete the check. Use a separate channel you already trust.',
  ],
  invalid: [
    'Check the input',
    'At least one address failed the format check. Stop here and ask for a fresh copy.',
  ],
  different: [
    'Addresses differ',
    'Stop. Both pass the SDK format check, but the full addresses differ. Call your contact before doing anything else.',
  ],
  same: [
    'Exact match',
    'Every character matches. Confirm the person, token and network separately before using AnomaPay.',
  ],
}
const labels = ['Payment request', 'Trusted copy']
function bars(state) {
  let lines = ''
  for (let i = 0; i < 59; i++) {
    const x = i * 6.6 + 9
    const shape = Math.sin((i * Math.PI) / 58) ** 0.65
    const height = (a) =>
      Math.round(
        3 +
          shape *
            (21 +
              Math.sin(i * 0.46 + a) * 13 +
              Math.cos(i * 0.19 + a) * 12 +
              Math.abs(Math.cos(i * 0.94 + a)) * 15),
      )
    const h = height(0)
    const k =
      state === 'same' ? h : state === 'different' ? height(3) : height(1.85)
    const top =
      state === 'empty' || (state === 'partial' && !data[0]) ? 0.45 : 1
    const bot =
      state === 'empty' || (state === 'partial' && !data[1]) ? 0.45 : 1
    lines +=
      '<path d="M' +
      x +
      ' 68v-' +
      h +
      '" opacity="' +
      top +
      '"/><path d="M' +
      x +
      ' 82v' +
      k +
      '" opacity="' +
      bot +
      '"/>'
  }
  $('wave').innerHTML = lines
}
function draw() {
  const { pair, state } = compare(...data)
  pair.forEach((item, i) => {
    const box = $('box' + i),
      key = $('key' + i),
      message = $('message' + i)
    box.dataset.status = item.status
    key.setAttribute('aria-invalid', String(item.status === 'invalid'))
    message.textContent = reading[i] ? 'Reading image…' : item.message
    $('help' + i).textContent = $('examples').hidden
      ? help[i]
      : i
        ? 'Usual chat · QR image from Maya'
        : 'Invoice email · Text'
    $('upload' + i).disabled = !$('examples').hidden
    $('mask' + i).hidden = item.status !== 'valid'
    key.hidden = item.status === 'valid'
    if (key.hidden) key.value = ''
    $('upload' + i).setAttribute('aria-label', 'Open QR image for ' + labels[i])
    $('meta' + i).textContent =
      item.status === 'valid' ? item.value.length + ' characters · Hidden' : ''
    $('reset' + i).hidden = (!data[i] && !reading[i]) || !$('examples').hidden
  })
  $('progress').textContent =
    pair.filter((v) => v.status === 'valid').length + ' / 2'
  $('result').dataset.state = state
  $('demo').hidden = !$('examples').hidden
  $('demo').disabled = data.some(Boolean) || reading.some(Boolean)
  let [title, detail] = statuses[state]
  if (state === 'invalid')
    detail = pair
      .map((item, i) =>
        item.status === 'invalid' ? labels[i] + '. ' + item.message : '',
      )
      .filter(Boolean)
      .join(' ')
  if (state === 'partial')
    detail =
      labels[data[0] ? 0 : 1] +
      ' accepted. Add the ' +
      labels[data[0] ? 1 : 0].toLowerCase() +
      ' from a separate channel.'
  if (!$('examples').hidden && state === 'different') {
    const n = Array.from(data[0]).findIndex((c, i) => c !== data[1][i])
    $('storyTitle').textContent = 'An invoice from Maya'
    $('story').textContent =
      'Maya sent her QR in your usual chat. The first ' +
      n +
      ' characters match her email invoice, but the next one differs. You call Maya. She sends a corrected invoice.'
  }
  if (!$('examples').hidden && state === 'same') {
    $('storyTitle').textContent = 'The corrected invoice'
    $('story').textContent =
      'All ' +
      data[0].length +
      ' characters now match the QR from your chat. You still need to confirm Maya’s identity, the token and the network. Never pay a sample address.'
  }
  $('jump').hidden = !['same', 'different', 'invalid'].includes(state)
  $('jump').textContent = title + ' ↓'
  $('jump').dataset.state = state
  if ($('decision').textContent !== title) $('decision').textContent = title
  if ($('explain').textContent !== detail) $('explain').textContent = detail
  bars(state)
}
function reset(i) {
  versions[i]++
  reading[i] = false
  $('key' + i).value = data[i] = ''
  $('image' + i).value = ''
  $('failure' + i).textContent = ''
}
function clear() {
  reset(0)
  reset(1)
  $('examples').hidden = true
  $('feedback').textContent = ''
  for (const id of ['owner', 'textOnly'])
    $(id).setAttribute('aria-pressed', 'false')
  draw()
}
function set(i, value) {
  versions[i]++
  reading[i] = false
  data[i] = value.trim()
  $('key' + i).value = data[i]
  $('failure' + i).textContent = ''
  draw()
}
async function demo() {
  if (data.some(Boolean) || reading.some(Boolean)) return
  const [version, secondVersion] = versions
  reading[0] = true
  draw()
  try {
    const raw = await readAddress(
      fixtureImage(mayaQR),
      () => versions[0] !== version,
    )
    if (
      !raw ||
      version !== versions[0] ||
      data[1] ||
      reading[1] ||
      versions[1] !== secondVersion
    )
      return
    $('examples').hidden = false
    $('repair').textContent = 'Try a match'
    // Commit the pair in one pass to avoid an intermediate status announcement.
    data[0] = sample(0)
    reading[0] = false
    versions[0]++
    set(1, raw)
    $('repair').focus({ preventScroll: true })
    const compact = matchMedia('(max-width: 780px)').matches
    if (
      compact ||
      $('decision').getBoundingClientRect().bottom > innerHeight - 130
    ) {
      $(compact ? 'jump' : 'workspace').scrollIntoView({ block: 'start' })
    }
  } catch {
    if (version === versions[0])
      $('failure0').textContent =
        'Could not open the sample QR. Try Chrome or Firefox.'
  } finally {
    if (version === versions[0]) {
      reading[0] = false
      draw()
    }
  }
}
function nextField(i) {
  const next = $('key' + (1 - i))
  if (next.hidden) $('result').focus()
  else next.focus()
}
async function readFile(i, file) {
  if (!file || !$('examples').hidden) return
  reset(i)
  reading[i] = true
  draw()
  const version = versions[i]
  const origin = document.activeElement
  try {
    const raw = await readAddress(file, () => version !== versions[i])
    if (raw && version === versions[i]) {
      set(i, raw)
      if (document.activeElement === origin) nextField(i)
    }
  } catch (ex) {
    if (version === versions[i])
      $('failure' + i).textContent =
        ex.name === 'Error'
          ? ex.message
          : 'Unable to read this image. Try another.'
  } finally {
    if (version === versions[i]) {
      reading[i] = false
      draw()
    }
  }
}
labels.forEach((label, i) => {
  const box = document.createElement('section')
  box.className = 'field'
  box.id = 'box' + i
  box.setAttribute('aria-labelledby', 'lbl' + i)
  box.innerHTML = `<div class="row"><label id="lbl${i}" for="key${i}"><span aria-hidden="true">0${i + 1}</span>${label}</label><button class="reset" id="reset${i}" aria-label="Remove ${label}" hidden>Remove</button></div>
  <p id="help${i}">${help[i]}</p>
  <div class="entry"><input type="password" autocomplete="new-password" data-1p-ignore data-lpignore="true" aria-describedby="help${i} message${i} tip" id="key${i}" spellcheck="false" placeholder="Paste Pay Address" autocapitalize="none">
  <div class="mask" id="mask${i}" hidden><span aria-hidden="true">••••••</span><span id="meta${i}"></span></div>
  <button class="qr" id="upload${i}" aria-label="Open QR image for ${label}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 2h5v5H2zM11 2h5v5h-5zM2 11h5v5H2zM10 11h2v3h4v2M16 10v2M11 16h-1"/></svg>Open QR</button>
  <input type="file" hidden id="image${i}" accept="image/png,image/jpeg"></div>
  <div id="message${i}" class="feedback"></div><div role="alert" id="failure${i}" class="error"></div>`
  $('fields').append(box)
  const input = $('key' + i)
  input.addEventListener('input', () => {
    if (!$('examples').hidden) return
    set(i, input.value)
    if (input.hidden) nextField(i)
  })
  input.addEventListener('paste', (event) => {
    if (!event.clipboardData || !$('examples').hidden) return
    const file = event.clipboardData.files[0]
    if (file) {
      event.preventDefault()
      readFile(i, file)
      return
    }
    // Password inputs silently remove line breaks. Inspect the original first.
    const text = event.clipboardData.getData('text/plain')
    if (!text) return
    event.preventDefault()
    set(i, text)
    if (input.hidden) nextField(i)
    else input.select()
  })
  $('upload' + i).onclick = () => $('image' + i).click()
  $('image' + i).onchange = (e) => readFile(i, e.target.files[0])
  $('reset' + i).onclick = () => {
    reset(i)
    draw()
    $('key' + i).focus()
  }
})
$('contrast').onclick = (e) => {
  const on = document.body.classList.toggle('contrast')
  e.currentTarget.setAttribute('aria-pressed', String(on))
}
$('clear').onclick = () => {
  clear()
  $('key0').focus()
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('clear').click()
})
window.addEventListener('pagehide', clear)
$('demo').onclick = demo
$('repair').onclick = () => {
  const aligned = compare(...data).state !== 'same'
  $('repair').textContent = aligned ? 'Try a mismatch' : 'Try a match'
  set(0, aligned ? data[1] : sample(0))
  $('repair').focus()
  if (matchMedia('(max-width: 780px)').matches)
    $('jump').scrollIntoView({ block: 'start' })
}
$('finish').onclick = () => {
  clear()
  $('key0').focus()
}
$('learn').onclick = (e) => {
  e.preventDefault()
  $('privacy').open = true
  $('privacy').querySelector('summary').focus()
  $('privacy').scrollIntoView({ block: 'start' })
}
for (const id of ['owner', 'textOnly'])
  $(id).onclick = () => {
    for (const option of ['owner', 'textOnly'])
      $(option).setAttribute('aria-pressed', String(id === option))
    $('feedback').textContent =
      id === 'owner'
        ? 'Try again. Two copies of the same mistaken message can match. Confirm who sent the address independently.'
        : 'Correct. The text agrees. A match alone cannot identify Maya or show which network she intended.'
  }
draw()
