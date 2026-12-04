# Skyline Portal - Notices + Fullscreen APK: Setup Guide

## A. Deploy order (do these in this order)

1. **Supabase**: open SQL Editor, paste `student-notices-migration.sql`, Run.
   (Check: Table Editor shows `student_notices`; Authentication -> Policies shows 5 policies.)
2. **Netlify**: upload the updated `index.html`, `admin.html`, `sw.js` (and keep `manifest.json`, `study.html` as they are).
3. Open the admin page, log in, open **Manage Student Notices**, publish a test notice.
4. Log in as a student: the notice bar appears under the header. Delete/deactivate the test notice: it disappears (instantly on most phones, at most ~90 seconds otherwise).

## B. Why the address bar shows in your APK (and the real fix)

PWABuilder normally produces a **Trusted Web Activity (TWA)**. A TWA hides the
address bar **only if Chrome can verify that your app owns the website** through a
file called **Digital Asset Links**. If verification fails, Chrome silently falls
back to a "Custom Tab", which is exactly what you see: URL bar + toolbar.
Editing `manifest.json` cannot fix this. I could not inspect your installed APK, so
check the following in order.

### Step 1 - Find the exact web address the APK opens
It is the "URL"/"Host" you typed in PWABuilder (for example `your-portal.netlify.app`).
Everything below must use that exact host.

### Step 2 - Publish `assetlinks.json` on that host
The file must open at:

    https://<your-host>/.well-known/assetlinks.json

Content (fill the two values, see Step 3):

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "YOUR.PACKAGE.NAME",
      "sha256_cert_fingerprints": ["AA:BB:CC:...:ZZ"]
    }
  }
]
```

Netlify checklist:
- Put it in the site folder as `.well-known/assetlinks.json` (the folder name starts with a dot).
- Add a `_headers` file in the site root so it is served as JSON:

      /.well-known/assetlinks.json
        Content-Type: application/json
        Access-Control-Allow-Origin: *

- Make sure there is **no redirect rule** (like `/* /index.html 200`) catching that path.
- Test in a normal browser: it must show the JSON text, not your portal page.

### Step 3 - Get the two values
- **package_name**: the "Package ID" you entered in PWABuilder (e.g. `com.skyline.portal`).
- **SHA-256 fingerprint** - depends on how you install the app:
  - **APK installed directly (WhatsApp/sideload)**: use the fingerprint of the signing key PWABuilder gave you.
    Open the downloaded ZIP: it contains `assetlinks.json` and `signing-key-info.txt`. Copy the SHA-256 from there.
    **Keep the `.keystore` file and its password safe forever** - every future update must be signed with it.
  - **Google Play**: use the fingerprint from Play Console -> Setup -> App signing ("App signing key certificate").
    If you use both, list both fingerprints in the array.

### Step 4 - Rebuild in PWABuilder
1. Go to pwabuilder.com, enter your portal URL, choose Package -> Android.
2. Options to check: **Display mode: Standalone**, **Status bar color / Navigation bar color: #0b1120**,
   **Splash screen colour: #0b1120**, **Notifications: off**, **Fallback behavior: Web View** (so a failed
   verification never shows a browser-style bar on phones without a recent Chrome),
   **Signing key: Use mine** (upload the existing keystore) so the fingerprint does not change.
   Keep the **same Package ID** as the old app so it installs as an update.
3. Increase the **App version** (e.g. 2 / 2.0.0.0), download, install the new APK.
4. Uninstall the old app first if Android says "app not installed" (signing key changed).

### Step 5 - Verify
- Install on a phone with Chrome updated. First launch needs internet (verification happens then).
- Open the app: no URL bar, no toolbar.
- If a bar still shows: the fingerprint, package name, host or file location is wrong. Re-check Steps 2-3
  (a one-character mismatch breaks it). You can test the file with Google's Digital Asset Links tester:
  `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://<your-host>&relation=delegate_permission/common.handle_all_urls`

### What the app does inside the TWA
- Links to other websites (skylinecomputers.netlify.app, Google reviews) open in a browser overlay on
  top of the app - this is normal and expected for off-domain links.
- Pages on **your own portal host** (index, study) stay fullscreen.

## C. What changed in the web code (for the fullscreen / native feel)
- Android Back now closes the menu or the notice reader first, returns from the password-reset screen to
  login, and only exits the app from the main login/dashboard screen.
- Viewport tag has `interactive-widget=resizes-content` so the on-screen keyboard resizes the page instead of covering the login fields.
- `overflow-x: clip` prevents sideways scrolling; existing safe-area handling (`viewport-fit=cover`, `env(safe-area-inset-*)`) is untouched.
- `manifest.json` needs no change (`display: standalone`, `start_url`, `scope`, colours, portrait are already correct).

## D. Offline / cache notes (`sw.js`, cache name bumped to v2)
- Old v1 cache is deleted automatically on the next app open; updated pages are fetched network-first, so they are not stuck.
- The service worker only touches files from your own site. Supabase (login, student data, notices, storage) is on another domain and is never cached by it.
- `admin.html` is never cached.
- Notices live only in memory; they refresh from Supabase when the connection returns (`online` event, app returning to foreground, 90-second poll, Realtime).

## E. Known note
`admin.html` links `manifest.webmanifest`, while the portal uses `manifest.json`. I left that untouched (admin is not part of the installed student app).
