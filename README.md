# Callsign

[Try the comparison](https://aliiqbal24.github.io/callsign-check/)

![Callsign. Check the address. Skip the recital.](public/cover.png)

**Compare two AnomaPay Pay Addresses by keyboard, pasted text or QR image.** Callsign announces a short result through a status region. A person using a screen reader can compare the full strings without listening to each character.

Built for the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), AnomaPay track. [Watch the 45-second pitch](https://aliiqbal24.github.io/callsign-check/pitch.mp4) · [Read the transcript](public/transcript.md) · [Captions](public/pitch.srt)

## Try it

1. Choose **Try a mismatch**. An invoice arrives by email. Maya also sends her QR in your usual chat. The first 91 characters of the invoice and QR agree. Character 92 differs. Callsign reports **Addresses differ**.
2. Press Enter on **Try a match** to replace the invoice with a corrected one. The original QR stays in place. The status changes to **Exact match**.
3. Choose **Try two QR codes**. One code matches Maya’s message, the other does not. The whole invoice is rejected. Choose **Scan one code** to recover.
4. Open **What stays visible?** to learn who can still see the invoice, how AnomaPay shields an internal transfer, and what a match can tell you. Answer the question at the end.
5. Press Escape. Both copies clear and focus returns to the first input.
6. For a manual test, paste the first line of [synthetic.txt](fixtures/synthetic.txt) into Payment request. Open [other.png](fixtures/other.png) in the Trusted copy field. Then replace it with [request.png](fixtures/request.png). The first comparison should disagree, the second should agree.

Practice uses the same local QR reader and SDK as manual entry. It disables manual changes while the samples are present. Exit practice before trying your own inputs. All fixtures are artificial byte patterns encoded for format demonstrations. Never pay a fixture. Use a single image containing one raw Pay Address. Payment links and public EVM addresses are rejected.

**One code per image.** The reader hides the decoded symbol in a temporary canvas and scans again. If it finds another symbol, even a duplicate or a link, the image is rejected. When the full scan fails, the reader may use separate halves to explain a rejection. It never accepts a result from a partial scan. Small, damaged, overlapping or poorly resolved symbols may still escape detection. If the original is ambiguous, ask your contact for a single image or the address as text through a separate trusted channel.

## How it works

The [Anoma App SDK](https://docs.anoma.net/sdk-overview) represents a recipient's public material as a Pay Address. Callsign uses the official SDK's isValidPayAddress, decodePayAddress and encodePayAddress functions from version 2.0.1. It requires canonical round-trip encoding for each string. Once both pass, Callsign compares the complete strings, trimming only outer whitespace and preserving case. A well-formed address can still be wrong. The visual wave is a state illustration, never a fingerprint or proof.

The most important action is getting the **second copy independently**. Ask the recipient through a channel you already trust. Two copies of the same bad message will match. Confirm the person, asset and network separately. An address match cannot confirm BNB Smart Chain, account ownership, key validity or settlement. This project provides accessible onboarding to AnomaPay. It never requests a wallet or executes transactions.

Read [AnomaPay’s privacy guarantees](https://docs.anoma.net/anoma-pay-privacy-guarantees) to distinguish a shielded internal transfer from the visible addresses at deposit and withdrawal. **Version scope.** The [SDK guide](https://docs.anoma.net/key-management#pay-address-encoding) describes a 180-character address. The pinned [2.0.1 SDK](https://www.npmjs.com/package/@anomaorg/anoma-app-sdk/v/2.0.1) emits and accepts 184 characters for both supplied examples. Their length is a property of the fixtures. The app defers format decisions to the installed SDK and does not convert between versions. If an input is unrecognized, check the sender’s app version and source.

The app bundles fonts and code locally. Its production content policy disables network connections from scripts. The QR reader uses jsQR on a browser canvas. No analytics, server-side decoding, clipboard polling, remote fonts, cookies or local storage. External documentation opens only on request. Your browser, extensions, original image files, clipboard, autofill, and screen reader are outside the app's control. The input is masked during entry. After a successful format check, the field is cleared and replaced with a character count. Press Escape before leaving a shared device.

## Run and verify

Use Node 22.12 or newer with npm. No account, wallet, API key or cloud service is needed.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run preview
```

Open the local URL printed by Vite. For the interactive checks, set CHROME_PATH to a local Chromium or Chrome executable if it isn't at /usr/bin/chromium.

```sh
npm run verify
```

See [the test report and manual screen reader checklist](EVIDENCE.md). The checks run on the production build, including the invoice exercise, local text and image paste, delayed QR cancellation and 18 synthetic document tests and eight automated accessibility scans. Automated checks cannot establish full accessibility. Testing with screen reader users remains important.

## Files

- [src/check.js](src/check.js) contains address handling and fixtures.
- [src/main.js](src/main.js) owns local QR input, keyboard flow and status messages.
- [src/qr.js](src/qr.js) reads a PNG or JPEG on a temporary canvas.
- [proof.mjs](proof.mjs) runs the end-to-end browser checks.
- [public/licenses](public/licenses) contains third-party notices. The source code of Callsign is MIT licensed. The pitch uses a synthetic narrator and captures from this app.

The static output in dist can be hosted under a subpath. Build the site first so its assets and pitch video are included.
