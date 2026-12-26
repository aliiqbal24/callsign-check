# What the browser test demonstrates

On December 26, 2026, I ran the production build locally with Chromium 155 on Linux and Node 26.13.0. The [test script](proof.mjs) serves the app on a loopback address and opens a fresh browser context. Run `npm test` and `npm run verify` to repeat it. The SDK dependency currently produces a Node package resolution deprecation warning.

## One comparison, two representations

The [invoice text](fixtures/synthetic.txt) and [chat QR](fixtures/other.png) contain synthetic public data. Their decoded strings are 184 characters apiece, with the first difference at position 92. Both pass a round trip through the SDK. A short preview of either opening would look identical.

The Chromium accessibility tree for the mismatch contained the following status.

```text
- status:
  - heading "Addresses differ" [level=2]
  - paragraph: Stop. Both pass the SDK format check, but the full addresses differ. Call your contact before doing anything else.
```

The corrected invoice produces **Exact match**. The app exposes neither full address in this status. Assistive software can announce additional context, including field names. The checks measure what the browser exposes. They do not measure listening time, comprehension or usability.

## Results

| Check | Observed result |
| --- | --- |
| Five unit tests | All passed, including internal line breaks, character position and full comparison |
| Text and image paste | Synthetic paste events accepted the complete public sample and rejected a split string |
| Local QR reader | Imported PNG fixtures, blocked a URL, discarded an import that finished after Escape |
| Keyboard | First accepted input moved focus to the other field. The completed comparison focused the result. Practice toggled by Enter. Escape cleared the pair. |
| Lesson | Both answer choices returned distinct feedback and the exercise reset on exit |
| Production browser | Zero off-origin requests and zero client errors during the tested flow. Local and session storage remained empty. |
| Layout | No horizontal document overflow at widths 320, 390, 768 and 1024 CSS pixels during practice |

The axe scans included tags wcag2a, wcag2aa, wcag21a, wcag21aa and wcag22aa. Eight states had zero reported violations. The numbers of rules passed in each state were 27 for initial, 24 for manual mismatch, 27 for a rejected multi-code image, 27 for invalid input, 23 for practice, 23 for high contrast, 23 for multiple-code practice and 24 for the expanded lesson. Rule coverage varies by page state.

## What happens when a document contains two codes?

The browser test builds 15 multi-code documents in memory from the same synthetic addresses and a URL. Cases include horizontal and vertical layouts, a rotated JPEG, a duplicate, a three-code page and a QR containing a link. All 15 returned **Multiple QR codes**, without comparing either candidate. Three single-code controls returned the expected match, mismatch and match. A two-file paste was also rejected. The test checks that a previously confirmed match clears when a new image fails.

These are regression tests on fixed synthetic images. They cannot estimate the rate of missed symbols in real photographs. Never rely on the scanner to identify the intended recipient.

## Manual screen reader checklist

This is a proposed follow-up. No screen reader user study has been completed.

1. Use a desktop screen reader and keyboard. Find **Try a mismatch** and activate it. Check that the current result and corrected invoice action are discoverable without hearing the full address.
2. Press Enter to compare the corrected invoice. Listen for **Exact match** and the limits of the comparison. Tab to **What stays visible?** and check that both quiz buttons and their feedback are understandable.
3. Press Escape and confirm that focus returns to **Payment request**. Paste the first synthetic text line, then choose **Open QR image for Trusted copy** with the other image. Check for clear focus and no repeated announcement.
4. Repeat with a URL QR. Check whether the rejection makes the next step clear. Record the browser, screen reader and version with any observed issue.

The app does not verify ownership, valid key material, the chosen network, wallet compatibility or a completed payment. A QR should contain one raw Pay Address. Do not send funds to a sample.
