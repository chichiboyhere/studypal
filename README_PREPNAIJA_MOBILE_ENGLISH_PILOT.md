# PrepNaija / StudyPal — mobile Past Questions Engine, English pilot v1

## What this patch is for

Your PrepNaija-dev report confirms 1 eligible tester, 1 English release, 30 published tutor-verified questions and 3,491 staged candidates. This patch connects the existing mobile Auth v2 integration to that private English release, using the RPC installed in database/007_english_pack_pilot.sql. No additional SQL, Python importer run, publication or database password is required. The release is not publicly accessible: the signed-in, enrolled development account is required.

The existing five tabs, blue theme, account/Profile screen, 12 utilities, app.json, package identifiers and auth/session code remain unchanged. Only Past Questions (src/app/(tabs)/index.tsx) is replaced; new supporting files go in src/lib/english-pilot and src/components/past-questions. Your existing index.tsx was not supplied, so back it up first. Do not overwrite the other tabs or navigation layouts.

### Features
- Native Android/iOS SQLite cache, scoped by actual Supabase origin and Auth UUID. No session token or database secret is stored with the pack. Each validated full release is atomically replaced using a single bound SQLite upsert. Nothing is fetched from private tables directly.
- Checks the server's version, exact UTF-8 SHA-256, byte count, schema version, taxonomy relationships, questions/options/answers and quality counts before storing. An intact cache supplies the version/hash hint; unchanged releases return only metadata. The checksum is a corruption check, not a digital signature or DRM.
- Syncs on entering Past Qs, returning to the foreground, reconnecting while the tab is active, every five minutes while visibly active and connected, or pressing refresh. No background download service.
- Private development offline policy: up to 24 hours from last successful server validation, provided the normal AuthProvider still has/restores the same signed-in identity. An absent/expired session that cannot restore offline does NOT unlock the cache. Explicit server denial, paused/replaced-pointer response or invalid pack removes the local pack and hides it. Ordinary transient connection loss may use a recent intact cache; offline activity does not extend the permitted interval. The app's clock check is best-effort; this is not a production paid-access system or device-level encryption or instant offline revocation. A storage failure blocks practice with an error; do not rely on cache removal until storage is healthy.
- Direct filtering by exam year/topic/subtopic/branch, including related classifications, verified-only and bookmarks filters, ordered or random practice, previous/next/skip, correct answer and solution, completion summary. Bookmarks and latest answer for each question/revision are saved independently by account and project; old revision answers do not count in current-pack statistics. These are personal practice scores, not authoritative CBT marks.
- Safe text rendering with native Text: bold, italic, underline, line breaks, common HTML entities and Unicode/IPA. No WebView, active HTML, remote links, or external content rendering. This text-only English pilot intentionally does not implement MathJax, diagrams, shared passages, notes, community discussion, 9 other subjects, cloud progress sync, premium entitlement or free guest-download policy. MathJax/asset rendering will be part of the STEM pack phase. English will ultimately be free; this test still requires the allowlisted account.
- Only the local Past Qs screen has question analytics at this milestone; the existing Profile multiplication stats are unaffected.

## 1. Apply to StudyPal (not prepnaija-data)

Stop Expo (Ctrl+C). Back up or commit your mobile project. Extract this ZIP to a temporary directory. Merge its src folder into StudyPal's root. Allow the replacement of src/app/(tabs)/index.tsx only. The other files are new additions; if they conflict with your local work, stop and inspect. Keep tests and README outside src/app.

## 2. Install the new native packages

From PowerShell in StudyPal's root:

    npx expo install expo-sqlite expo-crypto @react-native-community/netinfo

Let Expo choose SDK-compatible versions. No changes to app.json or Supabase .env should be necessary. Keep the existing Auth/SecureStore configuration. If you use a custom native development client rather than Expo Go, rebuild it to include the new native dependencies as needed. The pilot is supported on Android/iOS; Expo web displays an informational screen rather than opening the private SQLite cache.

## 3. Type-check and launch

    npx tsc --noEmit
    npx expo start --clear

Stop and share exact TypeScript diagnostics if they occur. Do not suppress errors or change unrelated packages. The full app, installed SDK dependencies and native device were not available to the assistant, so no claim is made that the full project has been compiled or that the real mobile download has already succeeded.

## 4. First actual mobile question download

1. Open PrepNaija on the phone and sign in to the exact confirmed account enrolled in the English pilot. Open Past Qs. The tab checks the RPC automatically; initially it should show a loading indicator, then the English card.
2. Expect Version 1, 30 questions downloaded, 30 tutor verified. The backend reported 40,854 UTF-8 payload bytes and SHA-256 ec2b76e896c2e71276846d41ea5c95a1665a6855ef3ff9dd26002722d3f1fce6. The app validates the actual server-provided metadata, not a hardcoded version or checksum.
3. Choose a topic directly. Select a year and subtopic; confirm match count, clear filters, start practice, select an answer and tap Check answer. Check correct/incorrect styling and tutor explanation, underlined words and phonetic characters. Navigate Previous/Next, skip, complete, return to filters. Bookmark a question and try Bookmarked questions only.
4. Verify Answered/Correct/Bookmarked on the Past Qs screen. Clear filters and start random practice. A previously answered question may be practised again; the newest recorded answer replaces the earlier answer in history. Your current-round summary is separate from persisted latest-answer statistics.
5. Tap refresh while online. The same version should remain; the backend can return not_modified without retransmitting payload. Do not create another release just for this test.
6. Turn on airplane mode while signed in, then go to another tab and return to Past Qs. After the offline check/timeout, the saved questions should remain available with the offline notice. Test checking answers and bookmarking offline. Close/reopen the native app while offline if the existing Auth session is still restorable and within the pilot window. Do not sign out for the offline test: a guest cannot read the private cache. Restore connectivity and observe refresh. If it fails to resume automatically, tap the refresh icon.
7. Restore connectivity, sign out, and verify Past Qs no longer displays content. Sign back in as the same tester; history/bookmarks restore on this device. Optionally use a second confirmed, non-enrolled test account (only if permitted by SMTP) and verify it cannot download or see the other account's cache. Avoid sharing actual student data/credentials.
8. Test password recovery/session restoration separately if not already done.

Optional later revocation test (only after initial tests succeed): explicitly pause the English pilot in the dev SQL editor using database/012_english_pilot_pause.sql. No students should depend on this private pack. While online, press refresh and verify the old pack no longer opens. This operation removes only English publication pointers, not source questions, academic decisions or release history. Preview and republish the intended plan through database/011_english_pilot_publish_example.sql to generate version 2; re-open the app and verify new version and intact bookmarks. Do not pause or change the live release just to troubleshoot an unrelated client error.

## 5. Troubleshooting

- If "Your account has not been enrolled" appears, verify that the mobile app is connected to PrepNaija-dev and the authenticated user is exactly the allowlisted account. Do not grant anonymous permissions or put a service role secret in the app.
- If "release could not be validated" appears, run database/009_english_pack_preview.sql to check the development publication still exists, ensure Expo packages installed correctly, and send the observable error/screen state. Do not bypass checksum validation.
- If "connection required" appears in airplane mode, check the same session is still restored, the pack was downloaded previously and the last online check was within 24 hours. This pilot errs on the side of denying access without those conditions.
- If "Could not access local question storage" appears, check native modules/build and device storage. Do not clear the entire application or delete student records as a first resort.
- Do not run import_to_supabase.py while a pilot is published: its staging-only guard is still in place, as described in the earlier release README.

## 6. Testing in this delivery

21 local tests passed under Node 24 using synthetic packs and in-memory/mock remote transport plus an actual Node SQLite engine for the native SQL schema and bound statements. They cover byte checksums, strict validation, status handling, account change, offline expiry, rollback/corruption rejection, version change, filters, safe text and SQL account/project separation. We also checked 133 eligible questions from the earlier partial English fixture against the payload validator (not the exact live 30-question release). No real student content is bundled in this ZIP. The real Supabase RPC, Expo Crypto and native SQLite adapter, full TSX type-check and rendering require your device acceptance test.

Optional local tests (Node 24, from the extracted patch directory):

    node --test tests/english-pack.test.mjs

Next: verified phone download and offline testing, then full eligible English pack release, importer evolution, shared passage and diagram packs, offline MathJax, CBT, server entitlements and syllabus progress.

Official implementation references:
- https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/
- https://docs.expo.dev/versions/latest/sdk/crypto/
- https://docs.expo.dev/versions/v58.0.0/sdk/netinfo/
- https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal
