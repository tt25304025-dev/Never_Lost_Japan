# Permanent media authentication report

Date: 2026-12-12

Production remains `https://neverlost-japan.rttthushan2.workers.dev`. The live Worker was not redeployed. Current production version is `783fa56b-07dd-487d-a901-7bb91ac1a85c`. Health check returned HTTP 200 with 2664 catalogue resources.

## Selected authentication architecture

Backend Google Drive access uses a dedicated service account and the JWT bearer flow documented by Google for service accounts.

- Scope: `https://www.googleapis.com/auth/drive.readonly`
- Assertion audience: `https://oauth2.googleapis.com/token`
- Grant: `urn:ietf:params:oauth:grant-type:jwt-bearer`
- Signing: Web Crypto `RSASSA-PKCS1-v1_5` with the service-account PKCS#8 private key
- File access is limited to the private pilot folder or the two pilot files after the owner shares only those items with the service account as Viewer

The website user's Google login token is not used for storage authentication. Domain-wide delegation is not used. Access to the owner's entire personal Drive is not requested.

A static `GOOGLE_DRIVE_ACCESS_TOKEN` is accepted only in the test environment, or in development when `GOOGLE_DRIVE_ALLOW_STATIC_TOKEN` is true. Production rejects a static token.

## Automatic token renewal status

Implemented in `apps/api/src/media/drive-auth.ts`.

- The Worker signs a service-account assertion and exchanges it for an access token.
- The token is cached in the isolate and reused while more than five minutes of lifetime remain.
- Concurrent callers share one in-flight refresh.
- Token requests time out after 15 seconds and retry at most three times for network failures and retryable HTTP statuses.
- A Drive 401 clears the cache, forces one refresh, and retries the media request once.
- Rejected credentials return a sanitized error and do not include the provider response body, access token, or private key.
- Tokens and private keys are not logged and are not returned to the frontend.

Live renewal against Google was not executed. The service account does not exist yet, and credentials were not created.

Application media capabilities remain separate. They last 120 seconds and renew through `/resources/:code/capability/renew`. Capability renewal does not depend on the Google access-token cache.

## Required Worker secrets

Names only. None of these media secrets are set on the production Worker.

- `MEDIA_CAPABILITY_SECRET`
- `GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY`
- `MEDIA_PILOT_RESOURCE_CODES`
- `MEDIA_PILOT_ACCOUNT_EMAILS`

`MEDIA_DELIVERY_ENABLED` stays unset, so delivery remains disabled. The prepared local capability secret remains in the ignored file `apps/api/.dev.vars.media` and was not printed or committed.

Existing production secrets, names only: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Test results

- API tests: 44 passed, including Drive range delivery, PDF range delivery, capability renewal, guest denial, pending denial, banned denial, expired grant denial, tampered grant denial, download without permission denial, unpublished resource denial, pilot allowlist denial, service-account token caching, refresh before expiry, concurrent refresh coalescing, revoked-credential sanitization, and production rejection of a static token.
- Browser tests: 19 passed, 1 skipped. One earlier run failed the search filter case because the previous query was still applied; the same case passed on rerun, and the full suite then passed.
- API and frontend typechecks passed.
- Frontend production build passed.
- Production bundle private-marker scan passed.
- Production and local Wrangler dry-runs passed.
- Media integration unit tests: 4 passed.
- Pilot scripts validated the two reused synthetic files, refused upload without `--approve-upload`, registered the local pilot, and left delivery disabled.
- Live MP4 playback, playback longer than 120 seconds against Drive, live Google token renewal, mobile playback, fullscreen, live PDF viewing, and live range requests were not run. Those checks wait for owner authorization, upload, secret configuration, and explicit deployment approval.

## Google Cloud setup instructions

The existing project can support this setup. Do not change billing. Billing is already enabled on project `never-lost-japan`. Do not grant project roles to the service account. Do not enable domain-wide delegation. Do not share the educational collection.

The owner should perform these steps after approving credential creation:

1. Sign in to Google Cloud as `rttthushan@gmail.com` and open project `never-lost-japan`.
2. Enable only the Google Drive API: `https://console.cloud.google.com/apis/library/drive.googleapis.com?project=never-lost-japan`.
3. Open Service Accounts: `https://console.cloud.google.com/iam-admin/serviceaccounts?project=never-lost-japan`.
4. Create a service account named `neverlost-japan-media`. Do not assign a project role.
5. After approval, create one JSON key and store it outside this repository. Do not paste the key into chat or commit it.
6. Create a private Drive folder named `NeverLost-Japan-Pilot`. Do not make it public.
7. Upload only `synthetic-pilot.mp4` and `synthetic-pilot.pdf` from the local pilot folder. Do not regenerate them.
8. Share that folder, or only those two files, with the service account email as Viewer.
9. Do not change sharing on the existing educational collection.
10. Record the uploaded file IDs for server-side pilot registration. Keep them out of the browser responses.

Drive API is not enabled now. No service account was listed. Credentials and sharing were not changed.

## Pilot readiness

Local folder `NeverLost_Recovery/media-integration/NeverLost-Japan-Pilot` contains copies of the existing synthetic files.

- `synthetic-pilot.mp4`: 1,517,674 bytes, SHA-256 `75eb7912342f7fc9047a05a4c855b1fe905c652e8b35e1242554625a322a1114`
- `synthetic-pilot.pdf`: 676 bytes, SHA-256 `ce7148ca0a081f599506c9d592e514f9c59a9f33944a04eff5bcb19971588f61`

The folder is local, private, not uploaded, and not shared. The 2664 catalogue resources remain unpublished. Pilot delivery, when later enabled, is limited to listed resource codes and either the administrator or listed approved test accounts.

## Remaining owner approvals

- Approve Google Drive API enablement.
- Approve creation of the dedicated service account and its key.
- Approve creation of the private pilot folder, upload of the two synthetic files, and Viewer sharing limited to those items.
- Approve storing the Worker secrets listed above.
- Approve deployment, then approve enabling delivery only for the authorized pilot resources and approved test accounts plus the administrator.
- Approve publication of only those pilot resources if publication is required for the live check. The 2664 educational resources stay unpublished.

## Deployment and rollback commands

Do not run these until the owner explicitly approves deployment. Keep `MEDIA_DELIVERY_ENABLED` disabled until the authorized pilot is ready.

```powershell
npm run build --prefix apps/web-vite
cd apps/api
npx wrangler secret put MEDIA_CAPABILITY_SECRET
npx wrangler secret put GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL
npx wrangler secret put GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY
npx wrangler secret put MEDIA_PILOT_RESOURCE_CODES
npx wrangler secret put MEDIA_PILOT_ACCOUNT_EMAILS
npx wrangler deploy
```

Enter secret values only in the Wrangler prompt. Do not place them in command history or source files.

Rollback the current production version with:

```powershell
cd apps/api
npx wrangler rollback 783fa56b-07dd-487d-a901-7bb91ac1a85c --name neverlost-japan
```

Local pilot rollback, which does not change Drive permissions:

```powershell
python tools/content-manager/media-integration/pilot_ops.py rollback
```

## සිංහල සාරාංශය

Google Drive පසුබිම් ප්‍රවේශය සඳහා වෙනම සේවා ගිණුමක් සහ Google නිල JWT bearer ප්‍රවාහය තෝරා ගන්නා ලදී. අවසරය `drive.readonly` පමණි. වෙබ් අඩවි පරිශීලකයාගේ Google පිවිසුම් ටෝකනය ගබඩා සත්‍යාපනයට භාවිතා නොකෙරේ. හිමිකරුගේ සම්පූර්ණ පෞද්ගලික Drive එකට ප්‍රවේශය ඉල්ලා නැත. Domain-wide delegation සක්‍රීය කර නැත.

සේවා ගිණුම් ප්‍රවේශ ටෝකනය සේවාදායකයේ නිපදවා, කල් ඉකුත් වීමට පෙර ස්වයංක්‍රීයව අලුත් කිරීම ක්‍රියාත්මක කර ඇත. ටෝකනය ආරක්ෂිතව තාවකාලිකව තබා ගනී. එකවර බොහෝ අලුත් කිරීම් එක ඉල්ලීමකට සීමා කරයි. නැවත උත්සාහ සහ ජාල කාල සීමාවන් සීමිතය. ප්‍රතික්ෂේප වූ අක්තපත්‍ර සඳහා පිරිසිදු දෝෂ පණිවිඩයක් පමණක් ලබා දේ. ප්‍රවේශ ටෝකන සහ පෞද්ගලික යතුරු ලොග් නොකෙරේ. ඉදිරිපසට අක්තපත්‍ර නොයවයි. ස්ථිර ප්‍රවේශ ටෝකනය පරීක්ෂණ සඳහා සහ පැහැදිලි සංවර්ධන පරීක්ෂණය සඳහා පමණක් ඉඩ දේ. නිෂ්පාදනයේ එය ප්‍රතික්ෂේප කරයි.

අවශ්‍ය Worker රහස් නාම පමණි: `MEDIA_CAPABILITY_SECRET`, `GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY`, `MEDIA_PILOT_RESOURCE_CODES`, `MEDIA_PILOT_ACCOUNT_EMAILS`. මේ රහස් නිෂ්පාදන Worker එකේ තවම සකසා නැත. මාධ්‍ය බෙදාහැරීම අක්‍රීයව තබා ඇත.

API පරීක්ෂණ 44ක් සමත් විය. බ්‍රවුසර් පරීක්ෂණ 19ක් සමත් වූ අතර 1ක් මඟ හරින ලදී. Typecheck, නිෂ්පාදන ගොඩනැගීම, bundle ආරක්ෂණ පරීක්ෂාව සහ Wrangler dry-run සමත් විය. සජීවී Drive ධාවනය හිමිකරු අනුමැතියෙන් පසුව පමණි.

හිමිකරු අනුමත කළ පසු `never-lost-japan` ව්‍යාපෘතියේ Google Drive API එක පමණක් සක්‍රීය කරන්න. බිල්පත් සැකසීම වෙනස් නොකරන්න. භූමිකා නොදී `neverlost-japan-media` සේවා ගිණුම සාදන්න. යතුර ගබඩාවෙන් පිටත තබන්න. `NeverLost-Japan-Pilot` පෞද්ගලික ෆෝල්ඩරයට කලින් සාදන ලද කෘත්‍රිම MP4 සහ PDF ගොනු දෙක පමණක් උඩුගත කරන්න. ඒ ෆෝල්ඩරය හෝ ඒ ගොනු දෙක පමණක් සේවා ගිණුමට Viewer ලෙස බෙදා ගන්න. ෆෝල්ඩරය පොදු නොකරන්න. අධ්‍යාපනික එකතුවේ බෙදාගැනීම වෙනස් නොකරන්න.

දේශීය pilot ෆෝල්ඩරය සූදානම්ය. ගොනු උඩුගත කර නැත. පවතින අධ්‍යාපනික සම්පත් 2664 ප්‍රකාශයට පත් කර නැත. නිෂ්පාදන යෙදවීම වෙනස් කර නැත. වත්මන් නිෂ්පාදන අනුවාදය `783fa56b-07dd-487d-a901-7bb91ac1a85c` වේ.

තවම අවශ්‍ය හිමිකරු අනුමැති: Drive API සක්‍රීය කිරීම, සේවා ගිණුම සහ යතුර සෑදීම, පෞද්ගලික pilot ෆෝල්ඩරය, ගොනු දෙක උඩුගත කිරීම සහ සීමිත බෙදාගැනීම, Worker රහස් ගබඩා කිරීම, යෙදවීම, සහ අනුමත pilot සම්පත් සඳහා පමණක් බෙදාහැරීම සක්‍රීය කිරීම.

යෙදවීම අනුමත වූ පසු ඉහත PowerShell විධාන භාවිතා කරන්න. රහස් අගයන් විධාන ඉතිහාසයට හෝ මූලාශ්‍ර ගොනුවලට නොදමන්න. ආපසු හැරවීම: `npx wrangler rollback 783fa56b-07dd-487d-a901-7bb91ac1a85c --name neverlost-japan`.
