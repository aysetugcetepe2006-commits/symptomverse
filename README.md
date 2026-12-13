# SymptomVerse – Deployment Guide (Group G-42)

SymptomVerse is an educational web application that simulates four health conditions: cataract, age-related hearing loss, essential tremor and homonymous hemianopia. Google Gemini generates realistic photos of everyday places, locates the objects in them and reads spoken announcements. If the live AI service is unavailable, the site uses a saved, team-reviewed AI photo library.

## Project structure

```
index.html          Home page (value proposition, modules, target users)
simulate.html       Simulator: condition → environment → activity → AI photo → task → results
admin.html          Team tool: builds the AI photo library (fallback photos)
institutions.html   Licence plans and pilot request form (BMC: Revenue Streams, Channels)
about.html          Team, how the AI is used, medical sources, disclaimer, privacy
feedback.html       Anonymous 5-item Likert survey (success measurement)
css/style.css       Shared styles
js/common.js        Shared header/footer and form submission
js/content.js       Conditions, environments, sound list, medical texts and sources
js/announce.js      Announcement generator (supermarket/café/classroom/street), shared by browser and server
js/sounds.js        Sound engine: hearing-loss filter, background noise, 20 sound effects
js/simulator.js     Simulation effects and interactive tasks
js/scenes.js        Illustration on the home page (decorative only)
assets/library/     AI photo library (library.json), created with admin.html
api/scene.js        Server: realistic photo with Gemini + locating the objects in it
api/speech.js       Server: reads announcements with a Gemini voice
api/feedback.js     Server: receives survey answers and pilot requests
tests/test-scene.js Automated tests for the server functions (no API key needed)
vercel.json         Vercel settings
```

There is no build step. The static files and the three server functions run on Vercel as they are.

## 1. Get a domain

Suggested names (check availability before buying):
`symptomverse.com`, `symptomverse.app`, `symptomverse.org`, `symptomverse.education`

Where to buy:
- **Cloudflare Registrar** or **Namecheap**. Prices depend on the extension; `.com` is usually among the cheapest.
- The **GitHub Student Developer Pack** sometimes includes a free domain for one year with a university email. Offers change, so check the current list.

## 2. Hosting on Vercel

1. Upload the code to a GitHub repository (the contents of the `symptomverse` folder, not the folder itself).
2. Go to https://vercel.com, sign in with GitHub → **Add New → Project** → select the repository → **Deploy**.
   - Framework Preset: **Other**. Leave Build Command and Output Directory empty.
3. After a few seconds the site is live at an address like `symptomverse-xxx.vercel.app`.

## 3. Gemini API key

1. Go to https://aistudio.google.com and create a key with **Get API key**.
   - Image models may require billing to be enabled. Set a budget alert in Google Cloud (for example, $5).
2. In Vercel → Project → **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` = your key **(required)**
   - `ADMIN_KEY` = a password you choose (removes the hourly limit in the library builder)
   - Optional model settings (update these if Google renames its models):
     - `GEMINI_IMAGE_MODEL`: photo generation, default `gemini-3.1-flash-image`
     - `GEMINI_VISION_MODEL`: locating objects in the photo, default `gemini-flash-latest`
     - `GEMINI_TTS_MODEL`: reading announcements, default `gemini-2.5-flash-preview-tts`
3. Go to **Deployments → ⋯ → Redeploy**.
4. Test: Simulations → make your selections → *Generate scene & start*. The top-left corner of the scene should say **"AI-generated photo"**. If it does not, read the error in Vercel → **Logs**.

### AI photo library (fallback photos)

When the live AI is unavailable, the cataract, hemianopia and hearing tasks use saved AI photos. The library starts empty, so build it once after adding the key:

1. Open `https://your-domain/admin.html` and enter your `ADMIN_KEY`.
2. Press **Generate photos**. Three photos per environment are recommended; each takes 15–40 seconds.
3. Check every photo: untick wrongly labelled objects and bad photos.
4. Press **Download library.json**.
5. On GitHub, replace `assets/library/library.json` with the downloaded file (open the `assets/library` folder → **Add file → Upload files**). Vercel publishes it automatically.

> The API key is never written into the HTML or JavaScript files. The browser only sends the menu selections to `/api/scene` and `/api/speech`.
> Each IP address is limited to 20 photos and 60 announcements per hour (change `max` in `api/scene.js` and `api/speech.js`).

### Testing the AI part without an API key

**a) Automated tests (on your computer, with Node.js 18+):**
```
node tests/test-scene.js
```
Gemini's responses are replaced with fake data and 27 cases are checked: photo generation with object detection, cleaning of bad detections, announcement speech, wrong key, timeouts, invalid selections, the rate limit, and that the key never appears in a URL. The real prompt sent to Gemini is also printed.

**b) Mock mode (to try the whole live site):**
Vercel → Environment Variables → `AI_MODE` = `mock` → Redeploy.
Instead of calling Gemini, the server returns a test image with labelled coloured boxes, and the scene shows **"Test mode · mock scene"**. The find-the-object tasks work with these boxes, and announcements are read by the browser's own voice. This tests the full chain without a key: browser → `/api/scene` → image → effect → task.
**Delete** the `AI_MODE` variable when you add the real key.

**c) First test with the real key:** keep Vercel **Logs** open. If something fails you will see a line such as `Gemini image error 403` (invalid key), `429` (quota reached) or `404` (wrong model name; update the matching `GEMINI_..._MODEL` variable).

## 4. Connect the domain to Vercel

1. Vercel → Project → **Settings → Domains** → add your domain, for example `symptomverse.com`.
2. Create the DNS records Vercel shows in your domain provider's panel (usually an **A** record for the root and a **CNAME** record for `www`).
   - On Cloudflare, set these records to **DNS only** (grey cloud).
3. The site opens on your domain within a few minutes to a few hours. The HTTPS certificate is added automatically.

## 5. Collect survey answers in Google Sheets (recommended)

All answers already appear in Vercel Logs as `SV_ENTRY` lines. To collect them in a table:

1. Create a new Google Sheet → **Extensions → Apps Script** → paste this code:

```js
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const sh = SpreadsheetApp.getActive().getSheetByName(d.type) || SpreadsheetApp.getActive().insertSheet(d.type);
  if (sh.getLastRow() === 0) sh.appendRow(Object.keys(d));
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(k => d[k] || ""));
  return ContentService.createTextOutput("ok");
}
```

2. **Deploy → New deployment → Web app**, access: *Anyone* → copy the URL.
3. In Vercel, add `FEEDBACK_WEBHOOK_URL` = that URL → Redeploy.

Survey answers and pilot requests are written to two separate sheets named `feedback` and `pilot`.

## 6. Final checklist

- [ ] The site opens on the real domain with HTTPS
- [ ] AI photos are generated (or loaded from the library) for the three photo-based conditions in all four environments; tremor opens without choosing an environment
- [ ] The objects asked for in the find tasks are really in the photo
- [ ] The AI photo library is built and uploaded to GitHub (at least 2 photos per environment)
- [ ] Tasks can be completed on desktop and mobile
- [ ] Sounds and announcements work in the hearing module (Chrome, Edge or Safari; headphones at a low volume)
- [ ] The results screen shows the with/without simulation comparison
- [ ] Survey answers arrive in the Sheet or the Logs
- [ ] Medical texts have been reviewed by Zeynep and Ayşe (`js/content.js` → `education`)

## Editing the texts

Condition descriptions, sound names, medical texts and sources are in one file, `js/content.js`. Announcement wording is in `js/announce.js`. Both can be edited without programming knowledge; keep the quotation marks and commas as they are.
