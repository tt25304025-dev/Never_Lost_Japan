# Live media pilot final report

Date: 2026-12-14

## Pilot URLs

- Video: https://neverlost-japan.rttthushan2.workers.dev/resources/PILOT-VID-001/watch
- PDF: https://neverlost-japan.rttthushan2.workers.dev/resources/PILOT-PDF-001/read

## Credential configuration

The local service-account JSON was used from disk. Its contents were not printed or committed.

Verified identity: `neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com`.

The key was stored outside the repository. The copy that had been placed in the project directory was removed.

Worker secrets configured, names only:

- `GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY`
- `MEDIA_CAPABILITY_SECRET`
- `MEDIA_PILOT_RESOURCE_CODES`
- `MEDIA_PILOT_ACCOUNT_EMAILS`
- `MEDIA_DELIVERY_ENABLED`

Pilot resource codes: `PILOT-VID-001`, `PILOT-PDF-001`.

The service account read both private pilot files. PDF metadata and bytes matched SHA-256 `ce7148ca0a081f599506c9d592e514f9c59a9f33944a04eff5bcb19971588f61`. MP4 metadata matched SHA-256 `75eb7912342f7fc9047a05a4c855b1fe905c652e8b35e1242554625a322a1114`, and a Drive range request returned HTTP 206 for bytes 0-1023 of 1517674.

No additional files were uploaded.

## Deployment

Deployment version: `cbfac76b-3389-4896-a77d-6c939abe26b0`

Worker: `neverlost-japan`

Production URL: https://neverlost-japan.rttthushan2.workers.dev

Rollback command:

```powershell
cd apps/api
npx wrangler rollback 19beab06-855f-4664-a568-7e83356c9871 --name neverlost-japan
```

The earlier working version `783fa56b-07dd-487d-a901-7bb91ac1a85c` remains available if a full rollback before the pilot deployment is required.

API tests: 44 passed. Typecheck, production build, private-marker scan, Wrangler dry-run, and post-deploy smoke checks passed.

## Live video results

Administrator watch access returned 200 with a 120-second capability. The response did not include a Drive file ID or private key.

- Playback started. Duration was 130 seconds. `currentTime` advanced and the player reached the end at 130 seconds.
- Playback continued past 120 seconds. A sample at 121.07 seconds was still playing, and playback then ended at 130 seconds.
- Seeking to 12 seconds succeeded.
- Range request `bytes=0-2047` returned HTTP 206, `video/mp4`, 2048 bytes.
- Seek range `bytes=100000-100099` returned HTTP 206, 100 bytes.
- Capability renewal returned 200, and the renewed capability served `bytes=200000-200063` as HTTP 206.
- Mobile viewport 390×844 started playback. After about 3 seconds, `currentTime` was 2.97, paused was false, and no media error was present.
- Authorized download returned 200, 1,517,674 bytes, `attachment; filename="PILOT-VID-001.mp4"`. The download button was enabled and the click produced no reader error.
- Fullscreen was requested. The automated browser did not enter fullscreen.

## Live PDF results

Administrator read access returned 200 after PDF media recording was allowed for the PDF storage provider.

- PDF.js opened the document and rendered page 1.
- The reader reported `Page 1 of 1`. Previous and next stayed disabled because the synthetic PDF has one page.
- Zoom changed the rendered page width.
- Full PDF response returned 200, `application/pdf`, 676 bytes, starting with `%PDF-`.
- Range `bytes=0-7` returned HTTP 206.
- Capability renewal returned 200, and the renewed capability served `bytes=0-3` as HTTP 206.
- Authorized download returned 200, 676 bytes, `attachment; filename="PILOT-PDF-001.pdf"`. The download button was enabled and the click produced no reader error.
- PDF fullscreen was requested. The automated browser did not enter fullscreen.

## Token renewal

Live Google token issuance succeeded with the service-account key. Two real token exchanges each returned `expires_in` 3599, and the issued tokens were different. This is actual Google token generation, not the mocked expiry test.

Production delivery continued to read Drive after the first token generation, including later range requests and renewed capabilities. The Worker caches the Google access token and renews it before expiry. A live wait for the one-hour Google token lifetime was not performed.

Application capability renewal was verified separately and succeeded for both the video and the PDF.

## Security results

- Guest watch, read, and download requests returned 401.
- Tampered capability returned 401.
- Expired capability returned 401 with `Media capability has expired`.
- Unpublished educational resource lookup returned 404.
- Pending account denial was not executed live. Only the administrator account exists, and that account was not banned.
- Banned account denial was not executed live, for the same reason.
- Allowlist denial for a separate approved account was not executed live because no second approved account exists.
- Public and authorized responses checked during the pilot did not include Drive file IDs or credential values.

## Catalogue, login, and admin

The original 2664 educational resources remain unpublished. Catalogue identity checksum remains `0f7a993be7ebc2652c076827fda61b99`. Published educational resources: 0. Published pilot resources: 2.

Existing login remains working. The signed-in administrator session restored, and `/login` redirected the signed-in administrator to the account page.

Admin access remains working. `/api/v1/me` returned 200 for the administrator. `/api/v1/admin/statistics` returned 200. The admin panel loaded and reported 2,666 resources and 2 published resources.

Health returned 200.

## Costs

No paid service was enabled. Drive API usage remained on the Standard Tier. No additional cost was observed.

## Remaining blockers

- A separate approved test account is still required for live pending, banned, and allowlist checks. Do not ban the owner administrator.
- Fullscreen could not be confirmed in the automated browser.
- The synthetic PDF has one page, so page changes were not available.

## සිංහල සාරාංශය

සේවා ගිණුම් අනන්‍යතාව `neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com` ලෙස තහවුරු කරන ලදී. යතුර ගබඩාවෙන් පිටත තබා, Worker රහස් සකසා, `PILOT-VID-001` සහ `PILOT-PDF-001` සඳහා බෙදාහැරීම සක්‍රීය කරන ලදී.

පයිලට් වීඩියෝ ලිපිනය: https://neverlost-japan.rttthushan2.workers.dev/resources/PILOT-VID-001/watch

පයිලට් PDF ලිපිනය: https://neverlost-japan.rttthushan2.workers.dev/resources/PILOT-PDF-001/read

වීඩියෝව තත්පර 120 ඉක්මවා ධාවනය විය. සෙවීම සහ HTTP 206 පරාස ඉල්ලීම් සාර්ථක විය. ජංගම පළලක ධාවනය ආරම්භ විය. PDF.js පිටුව විවෘත කර, විශාලනය වෙනස් විය. වීඩියෝ සහ PDF බාගැනීම් සාර්ථක විය.

Google ප්‍රවේශ ටෝකන දෙකක් සැබවින්ම නිකුත් විය. යෙදුම් හැකියා අලුත් කිරීම වීඩියෝවට සහ PDF එකට සාර්ථක විය.

අමුත්තන්ට ප්‍රවේශය ප්‍රතික්ෂේප විය. වෙනස් කළ සහ කල් ඉකුත් වූ හැකියා ප්‍රතික්ෂේප විය. ප්‍රකාශයට නොපත් අධ්‍යාපනික සම්පත ලබාගත නොහැකි විය.

මුල් අධ්‍යාපනික සම්පත් 2664 ප්‍රකාශයට පත් කර නැත. පිවිසුම සහ පරිපාලක ප්‍රවේශය ක්‍රියා කරයි.

යෙදවූ අනුවාදය `cbfac76b-3389-4896-a77d-6c939abe26b0` වේ. අමතර ගාස්තුවක් නිරීක්ෂණය නොවීය.

ඉතිරි සීමා: පොරොත්තු, තහනම් සහ ලැයිස්තු පරීක්ෂණ සඳහා වෙනම අනුමත ගිණුමක් නැත. ස්වයංක්‍රීය බ්‍රවුසරයේ පුළුල් තිරය තහවුරු නොවීය. කෘත්‍රිම PDF එකට පිටු එකක් පමණක් ඇත.
