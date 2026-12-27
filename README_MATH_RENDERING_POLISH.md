# Mathematics rendering polish (private mobile pilot)

## Apply

Stop Expo and back up your existing StudyPal project. Extract this ZIP and merge its contents into the StudyPal root, replacing only the following application file:

    src/lib/math-pilot/document.ts

This update does not replace MathQuestionCard.native.tsx or MathStudy.tsx. Keep the WebView<object> and ComponentRef<typeof ScrollView> TypeScript fixes already applied. No dependency reinstall, regenerated MathJax bundle, Supabase change, question download, or local database reset is needed.

Run from the mobile project root:

    npx tsc --noEmit
    npx expo start --clear

## Changes

- Raw TeX is hidden with visibility:hidden (not display:none) while the existing local MathJax SVG renderer measures and typesets it. A short "Preparing mathematical notation…" status appears. The card is revealed when typesetPromise completes. This removes the raw-text flash, but does not reduce MathJax's computation time. If startup stalls for eight seconds or fails, show the original notation where possible with a warning rather than an indefinite loading screen.
- The solution body is bounded to the answer card's width, with horizontal overflow as a fallback. After typesetting, formula SVGs and containers wider than the available space are given their own left-aligned scrollable row. Normal short equations retain their existing flow. The SVG is not compressed into unreadably small text. The width is rechecked on viewport changes. This is scoped to the solution for overflow, so existing question rendering is largely unchanged.
- Same local-only MathJax 3.2.2 and existing Content Security Policy, safe text handling, diagram bytes, question IDs, practice state and authorization.

## Device checks

Open Mathematics practice. Move through several questions and check both correct and incorrect answers. Confirm the raw LaTeX no longer flashes on a successful render, that normal inline notation is properly aligned, and that the loading status is brief. Reopen one or two of the previously troublesome solutions; swipe horizontally over each oversized equation, verifying both ends can be reached and the solution backdrop stays within the card. Also confirm that vertical scrolling and next/previous still work. Test airplane mode with the existing signed-in account and valid downloaded release.

If a specific solution continues to break the frame, please supply the question ID or a screenshot of the solution and, if possible, the LaTeX. We can reproduce that exact shape instead of applying wider changes to all questions.

## Tests

Seven new mocked DOM/lifecycle tests passed using Node 24 (success, failure, timeout, width recheck, reveal and security/layout source assertions); the 20 existing math-pack tests also passed against the replacement document. These are not an actual MathJax/WebView layout test. The live Expo native device test remains necessary.

Optional, with Node 24:

    node --test tests/math-rendering-polish.test.mjs
