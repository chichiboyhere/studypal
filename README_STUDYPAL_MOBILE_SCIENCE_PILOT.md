# StudyPal — private Physics and Chemistry mobile pilot v1

Backend receipt 27 December 2026: English v2 582, Mathematics v2 584, Physics v1 67 verified (3 diagrams), Chemistry v1 21 verified (2 diagrams). Existing English/Math releases are unchanged. Initial total: 1,254 private-pilot questions. The frontend reads authenticated release metadata; no question counts or hashes are hardcoded.

## Install into StudyPal (React Native), NOT prepnaija-data

1. Stop Expo (Ctrl+C). Back up or commit your working StudyPal project. Extract the ZIP to a temporary folder and merge src, scripts, tests and this README into its root. Replace the following three matching files (their prior behavior is retained):
   - src/app/(tabs)/index.tsx: four-subject selector, English default, existing Math and English routes retained.
   - src/lib/math-pilot/contract.ts: common image pack protocol parameterized by expected subject, with existing Math functions and types defaulting to Math.
   - src/lib/math-pilot/document.ts: same Math rendering polish, type-only change to accept any content with the required fields, and optional chemistry package config (defaults to off).
   Other files are additions. Your MathQuestionCard, MathStudy, existing English/Math SQLite stores, AuthProvider, profile, registered account, Utils, .env and navigation stay intact. If you made edits to the three replacement files, compare/merge before replacing.

2. No package installation should be needed if Mathematics works. Reuse existing mathjax@3.2.2, expo-sqlite, expo-crypto, NetInfo, react-native-webview. Generate a second local, full MathJax SVG bundle for Chemistry:

       node scripts/prepare-chemistry-mathjax.cjs

   It resolves the existing installed mathjax/es5/tex-svg-full.js and creates src/lib/science-pilot/mathjax-chemistry.generated.ts. The source bundle includes the mhchem extension. The renderer explicitly permits base, ams and mhchem only for Chemistry; Math and Physics continue to use base/ams and the existing mathjax.generated.ts. No CDN/runtime fetch. If the generator fails, stop and share the error. Do not delete or replace your existing MathJax bundle; if that old generated file is missing, use the prior node scripts/prepare-mathjax.cjs command.

3. Optional local tests (Node 22.13+ or 24):

       node --experimental-strip-types --test tests/science-pack.test.mjs

   17 new tests should pass. The included logs show all 17 new and 48 previous regression tests passed here against source copies and simulated download data, real in-memory SQLite SQL, and VM renderer control-flow checks. The actual full Expo project, locally installed WebView/MathJax, live Supabase data and phone runtime were not available here. The following TypeScript and device acceptance tests are required:

       npx tsc --noEmit
       npx expo start --clear

   Stop and share exact diagnostics for any TypeScript errors. No extra SQL, OpenAI, payment, or public publication is required.

## Phone acceptance test (existing private tester account)

1. While online and signed in, go to Past Qs. English and Mathematics still show the same 582 and 584, current history/bookmarks retained. Physics and Chemistry are new choices in the 2-by-2 subject selector.
2. Select Physics, wait for the pack validation to finish. Expect v1, 67 downloaded, 67 tutor verified, 3 with diagrams, zero provisional. Select "Diagram questions only" with other filters cleared, expect 3 matching questions. Start practice. Test each image, scientific equations/units, check correct and incorrect answers, previous/next, bookmark.
3. Select Chemistry. Expect v1, 21 downloaded, 21 tutor verified, 2 with diagrams, zero provisional. Select "Diagram questions only", expect 2 matching questions. Test images, options, chemical subscripts/superscripts/reactions and step-by-step solutions. Chemical notation inside supported math delimiters can use mhchem's \ce and \pu commands. A renderer error warning or original-notation fallback should be reported; do not count that as a successful typesetting test.
4. Clear filters and test Exam year, Topic and Subtopic. Branch is hidden if syllabus has no branch records. Test a long solution, ensuring the previous bounded horizontal scrolling/loading fix still works. Bookmark and answer questions in each subject; switch between subjects and check saved and attempted counts remain separate. Switching subjects intentionally resets in-progress practice/filter selections, not saved history.
5. After BOTH first downloads have completed, enable airplane mode while still signed in. Switch tabs and return to each Science subject. Await connection check/timeout, then exercise the diagrams and answers; the label should show offline. Restore connectivity and refresh. An unchanged pack revalidates without re-downloading already checked diagram bytes.
6. Check English & Mathematics remain functional online/offline. While online sign out (private packs must become inaccessible); sign back into the same enrolled account and confirm histories persist. This is a private dev tester pilot, not general premium access or production DRM.
7. Send TypeScript output and the observed counts, diagram display, chemical notation, offline behavior, and any screenshots/error descriptions with subject/question ID. All diagrams should be checked for association with their question; hashes only validate byte integrity.

## Data isolation and release safety

New native SQLite database prepnaija-science-pilot-v1.db uses project origin, account Auth UUID and subject ID in every pack/bookmark/answer read/write/remove and key. Existing Math/English database names and contents remain unchanged. Each science download uses prepnaija_science_pilot_pack and _asset with the exact subject ID. Payload bytes/hash, per-image bytes/hash, revision/classification identity and final header confirmation precede the transactional cache commit. A new release stops stale content before replacing it. Explicit server denial invalidates that subject's pack, not another subject or another user's cache. 24-hour bounded offline grace period follows the already working pilot design (not instant offline revocation or DRM). The frontend does not grant premium entitlements from local data.
