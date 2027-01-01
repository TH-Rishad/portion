# Profiles, storage and sync

Each profile has its own food diary, recipes, plans, shopping lists, goals, measurements and reports. Choose a nickname and a long unique passphrase. Store it in a password manager. There is no reset service.

## Choose where to save

**This device** saves an encrypted profile in your browser. Anyone with access to that browser can see the nickname, profile code, update time and storage choice. Lock the profile before handing over a shared device. Closing the app clears its in-memory unlock key. Clearing site data or using private browsing can erase your local records.

**Device + Drive** also writes encrypted revisions to a hidden app folder in the Google account you authorize. Google receives file sizes, timestamps and random revision and profile identifiers. This app requests access only to its own application data. A username and passphrase in Portion do not create a Google account.

## Move an existing diary

Use **My targets → Export data** in the previous version. In this version choose **New profile → Import an existing Portion diary**, select that JSON file and create the profile. Check a few entries before deleting any old copy. JSON, CSV and PDF exports are unencrypted. Keep them out of shared folders and source control.

## Enable Drive for your installation

Only the person setting up the website needs a Google Cloud project. Other users grant permission using their own Google accounts.

1.  Open [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com).
2.  Open Google Auth Platform and set up Branding with the app name, support email and developer contact. Choose External for a personal Gmail account. While testing, add your own address under Audience → Test users. Add only testers you intend to invite.
3.  Under Data Access add `https://www.googleapis.com/auth/drive.appdata`. No general Drive permission is needed.
4.  Under Clients create a **Web application** OAuth client. In Authorized JavaScript origins add `http://localhost:4173` for local use. For hosting add the exact HTTPS origin, without a path. A URL ending in `/portion/` uses only its scheme and hostname. This app uses a popup, with no redirect endpoint.
5.  Copy the public client ID ending in `.apps.googleusercontent.com`. Open **Configure Google Drive** in Portion and save it, or set `PORTION_GOOGLE_CLIENT_ID` before building. A public client ID identifies the app. Never paste a secret, password or token there.
6.  Choose **Device + Drive** for a new profile or use the profile menu to enable Drive. Allow the Google popup and choose the correct account. Wait for **Synced with Drive**. On a second device use the same Cloud project and **Restore Drive**. Select the profile code and enter the same passphrase.

## What sync does

While unlocked and connected, Portion checks Drive on edits, on returning to the app and about every 90 seconds. Google may ask for permission again after the access token expires. After reopening, use **Profile & storage → Reconnect and sync**. Offline changes remain local until the next successful sync.

Wait for sync before switching devices. Conflicting histories pause syncing. Export the current diary, then restore the other revision as a separate local copy. Compare the two before choosing which to keep. There is no automatic conflict merge. Switching to local storage leaves previous revisions on Drive. Each change can add a snapshot. This version has no automatic cleanup and limits each upload to about 4.9 MB after compression, encryption and encoding.

## Privacy and removal

The host serves static assets and can log requests. Portion has no analytics or shared diary server. Choosing Drive loads Google Identity Services, subject to [Google’s Privacy Policy](https://policies.google.com/privacy). Only use a trusted installation on a trusted device. The running app has access to unlocked data. The website operator can change its code.

Export first. Clearing browser data for this origin removes all local profiles on that browser and may affect other sites on the same origin. To remove cloud copies, use Google Drive settings → Manage apps → Portion → Options → Delete hidden app data, if available. This covers every Portion profile for that Google account and app. Revoking access alone does not erase snapshots.

## Monthly reports

Choose Reports → Monthly and select the month. Totals and daily averages count days with food entries only. Partial days count. Goals apply from their saved date. The 2,000 kcal fallback and FDA Daily Values are reference figures. Missing nutrient values are flagged. Select CSV for a spreadsheet, or Print / PDF for a paper copy.

[Google Drive browser setup](https://developers.google.com/workspace/drive/api/quickstart/js) · [App data permissions](https://developers.google.com/workspace/drive/api/guides/appdata)
