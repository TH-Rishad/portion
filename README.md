# Portion

A private-by-default food diary and meal planner. This is a static web app with local profiles, optional Google Drive sync and no ChatGPT dependency. Publishing is a separate decision. The repository has no automatic deployment workflow.

## Install on your phone

Portion is a website that works like an app once it is on your Home Screen. There is nothing to download from an app store. The [full installation guide](https://th-rishad.github.io/portion/install.html) also covers backups, moving to a new phone and common problems.

### iPhone (Safari, iOS 16.4 or later)

1. Open [th-rishad.github.io/portion](https://th-rishad.github.io/portion/) in **Safari**.
2. Tap **Share**. If you don't see it, tap the menu button beside the address first (three dots on iOS 26).
3. Scroll down and tap **Add to Home Screen**. If **Open as Web App** appears, leave it on. Tap **Add**.
4. Open **Portion** from the Home Screen and create your profile there. Safari keeps a separate diary.

### Android (Chrome)

1. Open [th-rishad.github.io/portion](https://th-rishad.github.io/portion/) in **Chrome**.
2. Tap the three dots to the right of the address.
3. Tap **Install and create shortcut**, or **Add to Home screen** in some versions, then **Install**.
4. Open **Portion** from the Home screen or app list and create your profile.

### Create your profile

Choose **This device**, then enter a name and a passphrase of at least 10 characters. Save the passphrase somewhere safe, because nobody can reset it. Choose **Device + Drive** only if the site's owner has added your Gmail address. See [Sync with Google Drive](https://th-rishad.github.io/portion/install.html#drive).

The guide page's source is `public/install.html`. Keep these steps in line with it.

## Start on a computer

Install [Node.js 22.13 or newer](https://nodejs.org/). From the repository root run

```sh
node scripts/serve.mjs
```

Open [localhost:4173](http://localhost:4173) in a current browser. The checked-in `docs/` build works without a package install. On Windows with Node installed, double-click `Start-Portion.cmd`. Keep the server running while using the site. The server binds to this computer only. Use HTTPS hosting for a phone. Opening index.html as a file is unsupported.

## Start a profile

1. Choose **This device** for local use, or follow the [Google Drive setup guide](SETUP.md) for optional sync. Read the formatted guide at [localhost:4173/setup.html](http://localhost:4173/setup.html) after launching.
2. Choose a display name and unique passphrase. Save it securely. There is no recovery service.
3. If migrating from the original tracker, export the JSON under **My targets → Export data**. Choose **Import an existing Portion diary** while creating a new profile. The previous installation stays independent.
4. Set your targets or use the reference values until ready. Start with the editable sample food library. Your profile starts without meal records.
5. Use **Planner → Weekly rotation** to reuse one to three meal combinations. Shopping combines ingredients, subtracts stock for that week and lists selected shortfalls.
6. Select **Reports → Monthly** to generate a chart, totals, averages, target comparison and CSV or printable report. Entries are compared against goals in effect on each logged date. Days without food logs are excluded from food averages. Partial days count. Step averages count days with steps recorded, including zero.

## Scan labels and build recipes

Choose **Foods & recipes → Scan label**, or **Scan a new item** while logging a meal. Photograph the nutrition table straight on, drag the corners around it and select **Read label**. Compare each value with the photo, correct it, choose a category such as Dairy, Snacks or Condiments, then save. The item stays in your library, so a later meal only needs an amount. Enter the weight of one piece to log by pieces as well as by g or ml.

Reading happens in the browser with [Tesseract](https://github.com/naptha/tesseract.js). The photo is not uploaded or saved. The first scan downloads about 7 MB and later scans can work offline. English text on a flat, evenly lit label reads best. Curved, tilted or blurry labels often need typing. Labels that list salt are converted to sodium by dividing by 2.5.

To save a recipe, tick **Save this combination for later** in a meal, or choose **Select items for a recipe** in the library, tick the ingredients and enter their amounts. A recipe is logged as one item. A combo adds its separate items to another meal.

## Exercise and steps

Open **Exercise → Log workout** and select a resistance exercise. Choose how many sets you performed and enter the reps per set. Enter optional total external weight in kilograms and rest in seconds after each set except the last. For two dumbbells, enter their combined weight. A blank weight is unknown, and zero means bodyweight. Use **Fill blanks from set 1** for repeated values. Add another exercise or save the session. You can also enter custom resistance movements.

For example, log three sets of dumbbell bench press with 12, 10 and 8 reps. After sets one and two enter 75 and 120 seconds respectively. The saved workout shows 1:15 and 2:00. Rest is included in session duration. Repeat a previous workout to review it before saving. To remove one, choose **Edit → Delete → Confirm deletion**.

Strength history shows the last eight training days per exercise, including your heaviest set, reps and training volume. The week starts on Monday. Reports show training days, sessions, minutes, sets, reps, external load multiplied by reps, and recorded rest. Steps are a separate daily total. Neither steps nor exercise entries change calorie targets. Activity is already part of the target estimate.

## Water, measurements and progress

Log water from the diary or Compact Today. Record neck, waist and bicep in centimetres under **Weekly measurements**. Each week, starting Monday, holds one entry, and saving again in the same week updates it.

Open **Reports → Progress** to chart nutrients, weight, exercise and water against your targets, plus each measurement over 4 weeks, 3 months or 1 year. The dashed line is the target in effect on each date. Averages use days with entries. Exercise is compared by week. Set water and weekly exercise targets under **My targets**. Without one, water uses a 2,000 ml reference, and exercise uses your sessions multiplied by minutes if set.

## Add a day to an existing diary

Under **Profile & storage → Import a day**, select a readable Portion JSON file and review the date, meals, amounts and steps. Select **Import selected** to add the checked items. Matching entries in the same meal are skipped and replacing a different step count requires a checkmark. Review similar food names before saving. This only adds selected food entries and their definitions, plus steps if selected. Use the full new-profile restore for workouts, targets and other settings. Keep exports outside the repository.

## Google Drive in brief

Follow [SETUP.md](SETUP.md) for the full steps. In short, use a single Google Cloud project with the Drive API enabled. Create an OAuth client of type Web application, add your test users and authorize the JavaScript origin `http://localhost:4173`. Add the hosting origin later without its path, and the full hosting address as an authorized redirect URI for the iPhone Home Screen app. Request only `https://www.googleapis.com/auth/drive.appdata`. Supply the **public** client ID in Configure Google Drive or at build time via `google-client-id.txt` or `PORTION_GOOGLE_CLIENT_ID`. Never put a client secret or access token in the repository. Use the same Cloud project on your other devices.

Drive sync runs while connected and open. Reconnect after opening or token expiry. Use **Restore Drive** on a new device. Files live in a hidden app-specific folder. The backup file picker accepts a plain Portion JSON export, not a cloud snapshot. See the setup page for conflict handling, privacy and limitations. Before relying on sync, create a test profile and verify a round trip from a different browser.

## Build and test

```sh
npm ci
npm test
npm run build
npm start
```

New releases reach open copies by themselves: an unused start screen reloads, and an open diary shows an **Update** button once the new version has downloaded.

The build recreates `docs/` from `app/` and `public/`. Commit generated changes with their sources if using GitHub Pages. The tests cover calculations, reports, simulated sync, encrypted storage and profile separation. Live Google authorization requires your own OAuth setup.

## Hosting later

No custom domain is required. Keep the repository private and Pages disabled until you are ready. On an eligible plan choose **Settings → Pages → Deploy from a branch → main → /docs**. The project URL normally follows `https://OWNER.github.io/portion/`. GitHub Free supports Pages from public repositories. A private source repository generally needs a paid plan for Pages, and the published site can be public. An alternative is a static host connected to the private repo, with `npm ci && npm run build` and output folder `docs`. Prefer a dedicated HTTPS origin for a sensitive app. Other projects served from the same hostname share the browser storage and OAuth origin.

For home screen use, open the hosted URL in Safari on iPhone or Chrome on Android and add it to the home screen. On iPhone, tap Share → Add to Home Screen, keep **Open as Web App** on, then open the new icon and create your profile there. iOS keeps Safari and the Home Screen app separate, so a diary started in Safari has to be exported under **My targets** and imported in the app. In the installed app, exports open the share sheet, where **Save to Files** keeps a copy. Select **Compact Today** to remember a condensed view for this browser. The optional shortcut URL ends in `/#today`. Home-screen installation gives you a web app icon with an offline shell. Live home-screen widgets, App Store packages, automatic step imports and background cloud jobs are outside this version.

## Storage and limitations

- Local profile data is compressed and encrypted using browser Web Crypto with AES-GCM and a passphrase-derived key before IndexedDB storage. Nicknames and operational metadata are visible locally. Lock when finished. Recovery requires a backup or the correct passphrase and existing data.
- No backend stores users' meals in GitHub. The hosted site serves code, fonts, example foods and recipe templates. Device-only profiles need no Google login. A host can log web requests. Users should trust the host and its code before entering personal data.
- Drive stores encrypted revisions with opaque profile and revision identifiers. No token is persisted. Old revisions accumulate. Separate edits from two devices are combined, and the last saved copy wins only where both changed the same value. Export a copy before changing hosting origins.
- Any JSON, CSV or printed report exported manually contains readable personal data. Keep it private. This app has not undergone an independent security audit. Before public use review Google OAuth production requirements, retention, privacy disclosures and account recovery.
- Targets are estimates, not medical advice. Data sources include food labels, [USDA SR Legacy](https://fdc.nal.usda.gov/download-datasets/), [FDA Daily Values](https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels) and [Calculator.net](https://www.calculator.net/calorie-calculator.html). The app does not send your measurements to those sites.
- [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Drive app data](https://developers.google.com/workspace/drive/api/guides/appdata).

Fonts are distributed under the included OFL. Bundled library notices are included in the static build.
