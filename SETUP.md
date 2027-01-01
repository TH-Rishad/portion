# Profiles, storage and sync

Each profile has its own food diary, recipes, plans, shopping lists, goals, measurements and reports. Choose a nickname and a long unique passphrase. Store it in a password manager. There is no reset service.

## Choose where to save

**This device** saves an encrypted profile in your browser. Anyone with access to that browser can see the nickname, profile code, update time and storage choice. Lock the profile before handing over a shared device. Closing the app clears its in-memory unlock key. Clearing site data or using private browsing can erase your local records.

**Device + Drive** also writes encrypted revisions to a hidden app folder in the Google account you authorize. Google receives file sizes, timestamps and random revision and profile identifiers. This app requests access only to its own application data. A username and passphrase in Portion do not create a Google account.

## Move an existing diary

Use **My targets → Export data** in the previous version. In this version choose **New profile → Import an existing Portion diary**, select that JSON file and create the profile. Check a few entries before deleting any old copy. JSON, CSV and PDF exports are unencrypted. Keep them out of shared folders and source control.

## Enable Drive for your installation

Only the person setting up the website does this, once. It is free and needs no domain or payment card. Everyone else just signs in with their own Google account.

Portion has to run at a fixed address first. `http://localhost:4173` works on the computer that runs it. An iPhone needs the hosted `https://` address.

1.  Open [Google Cloud Console](https://console.cloud.google.com/), sign in, and create a project named Portion.
2.  Open the [Google Drive API page](https://console.cloud.google.com/apis/library/drive.googleapis.com) and choose **Enable**.
3.  Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and choose **Get started**. Enter the app name Portion, your email as support and contact address, and **External** as the audience.
4.  Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.appdata`. This lets Portion see only its own hidden folder, never your other files.
5.  Under **Clients**, create a client of type **Web application** and fill in two lists:

    | Field | Enter |
    | --- | --- |
    | Authorized JavaScript origins | `http://localhost:4173`, and the hosted address without a path, such as `https://OWNER.github.io` |
    | Authorized redirect URIs | the full hosted address with its final slash, such as `https://OWNER.github.io/portion/` |

    The redirect address is for the iPhone Home Screen app. **Configure Google Drive** in Portion shows both values for the address you have open.

6.  Copy the **client ID** that ends in `.apps.googleusercontent.com`. Save it as the only line of `google-client-id.txt` in the repository root and run `npm run build`, so every device already has it. To try it on one browser only, paste it into **Configure Google Drive** instead. The client ID is public. Never share or paste the client secret.
7.  Under **Audience**, either add each person's Google address as a test user, or choose **Publish app** so that anyone with a Google account can connect. In testing mode Google allows up to 100 listed people and asks for permission again every seven days. Google lists `drive.appdata` as a non-sensitive permission.

## Use one diary on two devices

1.  On the first device create a profile with **Device + Drive**, or open **Profile & storage → Enable Google Drive** in an existing one. Wait for **Synced with Drive**.
2.  On the second device open the same website, choose **Restore Drive**, pick the same Google account and enter the same passphrase. On an iPhone, add Portion to the Home Screen first and do this inside that app, because Safari keeps separate storage.
3.  From then on tap **Connect Drive** when Portion shows it. Google sign-in lasts about an hour and is never stored, so expect this each time you open Portion. On an iPhone you can connect from the unlock screen, before the passphrase.

## What sync does

While unlocked and connected, Portion checks Drive after edits, on returning to the app and about every 90 seconds. Everything in the profile is included. Offline changes stay on the device until the next sync.

If both devices changed the diary in the meantime, Portion combines the two copies. Meals, foods, recipes and workouts added on either device are kept, and water added on each is summed. If both changed the same value, such as the steps for one day or one food's nutrients, the copy saved last wins. An edit wins over a deletion. Each combined version is a new snapshot and the earlier ones remain. If two copies cannot be combined, sync pauses and nothing is lost: export a backup and use **Restore Drive** to open the other copy separately.

Switching to local storage leaves previous snapshots on Drive. Each change can add a snapshot. This version has no automatic cleanup and limits each upload to about 4.9 MB after compression, encryption and encoding.

## Privacy and removal

The host serves static assets and can log requests. Portion has no analytics or shared diary server. Choosing Drive loads Google Identity Services, subject to [Google’s Privacy Policy](https://policies.google.com/privacy). Only use a trusted installation on a trusted device. The running app has access to unlocked data. The website operator can change its code.

Export first. Clearing browser data for this origin removes all local profiles on that browser and may affect other sites on the same origin. To remove cloud copies, use Google Drive settings → Manage apps → Portion → Options → Delete hidden app data, if available. This covers every Portion profile for that Google account and app. Revoking access alone does not erase snapshots.

## Monthly reports

Choose Reports → Monthly and select the month. Totals and daily averages count days with food entries only. Partial days count. Goals apply from their saved date. The 2,000 kcal fallback and FDA Daily Values are reference figures. Missing nutrient values are flagged. Select CSV for a spreadsheet, or Print / PDF for a paper copy.

[Google Drive browser setup](https://developers.google.com/workspace/drive/api/quickstart/js) · [App data permissions](https://developers.google.com/workspace/drive/api/guides/appdata)
