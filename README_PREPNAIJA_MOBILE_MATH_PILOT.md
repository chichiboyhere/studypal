# StudyPal / PrepNaija — private Mathematics mobile pilot v1

The December 26 database receipt confirms that the development account can now fetch two releases: English v2 (582 questions: 34 verified, 548 provisional), Mathematics v1 (43 verified, no provisional, six diagram questions, six assets, 123,516 raw image bytes). The other eight subjects remain staged; two withheld Math candidates are excluded. This ZIP only changes the mobile application. There are no additional SQL commands or paid AI calls.

## Install into StudyPal (mobile app), not prepnaija-data

1. Stop Expo (Ctrl+C). Back up or commit your current mobile project. Extract the ZIP to a temporary folder, then merge its src, scripts and tests folders plus this README into StudyPal's root. The sole existing source file intentionally replaced is src/app/(tabs)/index.tsx. The other source files are additions. Keep existing English pilot, Auth, Profile, utilities, navigation, .env, app.json, and package IDs. If another new file name collides with your edits, inspect before replacing.
2. In the StudyPal root, run:

    npx expo install react-native-webview
    npm install --save-exact mathjax@3.2.2
    node scripts/prepare-mathjax.cjs

   This generates src/lib/math-pilot/mathjax.generated.ts from the installed MathJax SVG browser bundle; Metro bundles it into the app. It must exist before running TypeScript or starting Expo. Run the generator again if the file is deleted or MathJax is reinstalled. Do not fetch MathJax from a CDN at runtime. Existing expo-crypto, expo-sqlite and NetInfo native modules are reused. A custom development client must be rebuilt if react-native-webview is not already included. No production credentials should be added to the app.
3. Run:

    npx tsc --noEmit
    npx expo start --clear

   Stop and share exact diagnostics if TypeScript fails. Do not suppress errors or delete local data. The full StudyPal project and installed Expo dependencies were not available here; the actual device acceptance test is required.

## Device acceptance test

1. While online, sign in as the existing enrolled tester. Past Qs now has Use of English and Mathematics subject selectors. English opens by default and should retain v2 / 582 questions, 34 tutor verified, your existing answered/correct counts and bookmarks. Switching subjects does not reset saved history; an in-progress practice round/filter selections reset on switching subjects.
2. Tap Mathematics. During the initial release download expect a diagram verification progress indicator. After it completes, expect v1 / 43 downloaded, 43 tutor verified, six with diagrams, zero provisional (unless you deliberately published a newer release). The server's metadata and exact payload/asset hashes are validated, not hardcoded. On subsequent online refresh of the same release, no fresh image requests are needed.
3. Select any topic directly, or filter by year/branch/topic/subtopic. Clear filters. Start practice and test a fraction, superscript, square root, equation and a diagram (including solution and options with math). Tap A–D and Check answer. Test both correct and incorrect choices; solution should appear only after checking. Use Previous, Next, Skip, Bookmark and the practice summary. Check the subject-specific counts.
4. Check all six diagrams if practical. Inspect that the displayed question and diagram match one another; checksums prove bytes match the release, not academic correctness or that the diagram was associated with the right question.
5. While still signed in, turn on airplane mode. Switch to a different tab, return to Past Qs, then Mathematics. Wait for the connection attempt/timeout. Verify offline indication and intact diagrams, rendered mathematics and answers. Repeat English and confirm it still works. Restore connectivity and tap refresh if needed. Do not sign out to test offline.
6. While online, sign out; neither private pack should be accessible. Sign back in as the same tester and verify both packs' separate history persists. No data reset is needed.
7. Please share whether you observed typeset math, the correct diagram, offline rendering and the expected counts. Screenshots of any problematic question or error are especially useful. The native fallback shows the original notation and diagram with a warning if the WebView fails; a fallback is not a pass of the MathJax acceptance test.

## Implementation and limits

- Existing English PilotStudy, English database schema, storage/service, math utilities, Auth and Profile files are unchanged. Existing English lifecycle code has been moved into ScopedEnglish without altering its logic. The Mathematics screen mirrors the English practice UX but has its own renderer and storage; subject switching is explicit. This deliberately minimizes regression risk during the pilot; common practice UI can be consolidated after acceptance.
- Native cache is prepnaija-math-pilot-v1.db, isolated by Supabase project origin and signed-in Auth UUID. Local metadata + base64 image chunks are installed together in a SQLite transaction. Each image is checked by decoded byte count, MIME signature and binary SHA-256 against the authenticated release catalog; final metadata RPC checks the version and SHA again before install. A known newer release invalidates old cached content before downloading, so an interrupted update may require reconnecting rather than showing old content. Bookmarks and last answers live separately and are retained.
- The same 24-hour private offline policy as English applies. Ordinary network errors before learning of a changed release can use a still-valid cached pack. A known withdrawal, denial or pause hides/removes the pack, and stale versions cannot be installed. Offline access is contingent on a restorable signed-in session and device clock. This is not DRM, encryption of the question database, instant remote revocation while disconnected or a production premium entitlement.
- MathJax 3.2.2 is installed and bundled locally, with SVG output and base/AMS TeX, inline $...$, display $$...$$, and standard backslash delimiters. One local WebView draws the current question, options, diagrams and explanation; native study controls validate selection and save answers. The document escapes source text and permits only bare formatting tags; CSP blocks external content and active user HTML is never inserted. Not all LaTeX extensions are enabled. Unsupported notation may require tutor correction. Real WebView sizing, scrolling and formula render speed on the student's device still need testing.
- No WebView or MathJax runtime is needed for English. Web is informational only. No public or premium entitlement, CBT simulation, notes or leaderboard changes are included.
- Future review syncs: use scripts/sync_math_pilot.py with a freshly generated backend export in prepnaija-data; it preserves English and Math policies by default. Do not reuse old staging exports or use the old single-subject sync with Math live. Do not expand Math yet; first confirm this phone test. Expanding to all eligible verified + provisional Mathematics is a separate explicit publication decision.

## Tests

Node 24 tests (from extracted ZIP):

    node --test tests/math-pack.test.mjs

20 new offline contract, transport, rendering-source and SQLite-schema tests passed. Separately, the prior 21 English tests also passed unchanged. See tests/math-pack-results.txt and tests/english-regression-results.txt. The fixtures are synthetic; the exact live Supabase release and actual Expo native rendering were not executed in this environment. The build generator expects the installed npm package; no actual MathJax distribution or exam questions are included in the ZIP.

Implementation references:
- https://docs.expo.dev/versions/latest/sdk/sqlite/
- https://docs.expo.dev/versions/latest/sdk/crypto/
- https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md
- https://docs.mathjax.org/en/v3.2/options/input/tex.html
