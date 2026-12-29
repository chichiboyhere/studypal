# StudyPal — Ten-subject private mobile pilot (v1)

Install after the backend ten-subject migration and first private release have passed. This is an incremental update to the working December 27 Science mobile patch. No new npm packages, MathJax generators, app.json, authentication, utilities, profile, notes or CBT changes.

## Merge into the React Native StudyPal root (NOT prepnaija-data)

Stop Expo (Ctrl+C). Back up or commit the working app. Extract the ZIP to a temporary location and merge src, tests and this README. Replace only these seven matching source files after checking for any personal edits:
- src/app/(tabs)/index.tsx — compact ten-subject selector, English default
- src/lib/math-pilot/contract.ts — expands the same validated image-pack contract to all eight non-English/non-Math subjects, Math default unchanged
- src/lib/science-pilot/subject.ts — explicit eight-subject allowlist (internal name retained)
- src/lib/science-pilot/service.ts — routes existing science RPCs unchanged; new subject RPCs for six additional subjects
- src/lib/science-pilot/platform.native.ts — original Physics/Chemistry SQLite file retained; new six use a separate SQLite file, no migration of prior content
- src/lib/science-pilot/platform.ts — matching web fallback signature
- src/components/past-questions/ScopedScience.tsx — subject-neutral private-pilot wording

Existing ScienceStudy, ScienceQuestionCard and MathJax bundles are reused, including Chemistry mhchem and the mathematical-rendering improvements. Existing English/Math stores and Physics/Chemistry caches, bookmarks, latest attempts and account identity are unchanged. All cache paths still bind project origin, Auth UUID and subject. Switching subjects resets in-progress practice but retains saved history. The full subject selector is a compact selection control with a scrollable modal, rather than five rows permanently consuming screen height. For new subjects, branch filters appear only if relevant, and diagram-only filtering appears only if pack contains diagrams.

## Tests

    node --experimental-strip-types --test tests/all-subjects.test.mjs
    npx tsc --noEmit
    npx expo start --clear

15 new tests expected on Node 22.13+ or 24. The included local test log covers 80 passing tests (15 new and 65 previous) against source copies, simulated pack downloads, real in-memory SQLite and renderer control flow. Full installed Expo project and physical phone were not available here; typecheck and on-device acceptance are required. Stop and send diagnostics if tsc reports any errors.

## Acceptance test (private enrolled tester, online)

1. Open Past Qs, choose the subject selector; confirm all ten entries. English, Mathematics, Physics and Chemistry still work, with existing history. Counts may increase after recent tutor review, so use the actual backend receipt as reference, not hardcoded historical counts.
2. Open each of Biology, Economics, Commerce, Government, Literature-in-English and Christian Religious Knowledge. Check their counts and Tutor verified totals match the backend receipt, zero provisional on first release. Test at least several varied questions per subject, including options and solutions, correct and incorrect answers, topic/subtopic and year filters, branches where present, bookmarking, images where present and quantitative Economics or Commerce math if available. Check no missing extract or diagram. Report questionable content by ID and subject.
3. Switch subjects. Confirm bookmarked and attempted questions are isolated. While still signed in and after first downloads, switch to airplane mode, revisit all six subjects and check questions, explanations and diagrams where available. Restore internet, refresh and sign out/sign back in. Old packs and account history should persist for that account. Explicit server denial blocks and invalidates the affected pack; existing 24-hour bounded offline grace is unchanged.
4. Only after these checks expand the new subjects to eligible provisional content. No new mobile patch needed to refresh later pack versions. No public/paid release is involved.

Report actual counts and any typecheck/device issues. The app is still the restricted development pilot, not production distribution; rights and authentication remain required.
