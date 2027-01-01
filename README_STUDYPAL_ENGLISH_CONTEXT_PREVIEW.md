# StudyPal – English passage practice preview v1

This development-only React Native patch follows the ten-subject mobile pilot.
It uses **15 entirely original sample questions**, grouped into three passages
(comprehension, cloze and register). It does not include the 80 private booklet
questions, connect to their Supabase staging tables, or enable their publication.
It contains no past or current prescribed-novel questions.

## Install into the React Native app, not prepnaija-data

1. Stop Expo (Ctrl+C) and commit or back up your working mobile project.
2. Extract the ZIP into a temporary directory; merge the src and tests folders
   and the README into the root of the existing StudyPal mobile project.
3. The only replacement is `src/app/(tabs)/index.tsx` (based on the
   December 29 ten-subject pilot). If you independently modified that file,
   compare it before replacing and retain your modifications. The addition is
   an English-only, `__DEV__`-guarded button and modal; all three existing
   ScopedEnglish, ScopedMath and ScopedScience components remain mounted/routed
   as before. The new preview files are additive; no package installation,
   app.json modification, database SQL, API token or new dependencies.
4. Run, in the mobile project root:

```powershell
node --experimental-strip-types --test tests/english-context-preview.test.mjs
npx tsc --noEmit
npx expo start --clear
```

Node 22.13+ or 24 is recommended for the tests, as with previous patches.
All 14 new tests should pass. Stop and share any TypeScript errors before
attempting further changes.

## Test on your phone

Sign in as usual in an Expo **development** build, choose Past Qs and Use of
English, and tap **Passage practice preview** below the subject selector.

- Choose “A school garden”; read the paragraphs and answer several questions.
  Check a correct answer and an incorrect answer; confirm clear explanations.
- Collapse the passage with Hide passage, move to another question, and use
  Read passage to retrieve the same context. Navigate directly using the question
  numbers. Previously checked answers should remain unchanged.
- Finish early with skipped questions. The summary must show answered,
  correct and unanswered separately. Review questions; try again for a clean run.
- Choose “Preparing for a debate”. Tap the numbered gaps out of order and verify
  each opens the matching question. After checking an answer, reopen the passage
  to see its gap marked. Try the register exercise “At the library” as well.
- With the signed-in development app running, enable airplane mode and test
  the preview again. Samples are bundled and require no network.
- Close via the top-right X or Android Back. The existing Past Qs screen should
  still be usable, including the other nine subjects. Check earlier attempts
  and profile scores are unchanged.
- Check legibility with larger device fonts and on narrow screens.
- The entry and preview are guarded by `__DEV__`; neither appears in a
  production release.

The preview stores choices/results only in React session state, resets when you
leave the exercise or close the preview, and does not write to SQLite,
AsyncStorage, existing question-bank history, leaderboard, or real analytics.
The next authorized release will need its own shared-context pack contract,
group-aware filter/sampling, versioned offline persistence and account-scoped
progress. Reading-text practice and CBT eligibility remain separate future
work; the 80 staged questions remain non-downloadable.

## Verification

14 new Node tests passed against the preview model/integration source.
All 80 existing pack regression tests also passed against merged source copies
(94 tests total, see tests/regression_results.txt).
Tests cover marker parsing, gaps, answer state, score accounting, navigation,
separation, dev-only entry and non-interference with existing subject routing.
The full installed Expo/React Native project and native runtime were not
available in this workspace. No full TypeScript build or physical-device UI
test was performed here; run the above checks locally.
