# Daybreak

A personal Home Screen app with five tabs. The repository root is the static site. Serve it directly with a web server. There is no package installation, compilation or build command.

## Launch recovery

The packaged source uses native ES modules. The hosted app also has a single-request startup script for in-app browsers. If the dashboard does not open, use **Try alternate launch** or visit `start.html` on the same site. This backup carries its own JavaScript and CSS and uses the same storage. Avoid clearing site data. When browser storage is blocked, Daybreak displays a temporary-session notice and cannot persist edits.

## Start on a computer

Unzip the download and open a terminal in the folder containing `index.html`. If Python is installed, run `python3 -m http.server 8080` and open [localhost](http://localhost:8080/). Opening the file directly with `file://` can prevent ES modules from loading.

## Deploy

### GitHub Pages

1. Create a repository and push the contents of this folder to the `main` branch. Keep `index.html` and `.nojekyll` at the root. Leave paths and filename capitalization unchanged.
2. Open **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, then **main** and **/(root)**. Save.
3. Open the HTTPS site shown by Pages once deployment completes. Relative paths support a repository subdirectory. Push subsequent changes to the same branch.

### Netlify Drop

Sign in to [Netlify Drop](https://app.netlify.com/drop) and drag in the extracted folder containing `index.html`. To update, use the same project's Deploys page and drop the revised folder there. For a linked repository, use the root as the publish directory and leave the build command empty.

### iPhone

Open the HTTPS site in Safari. Tap **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**. Launch it once while online. Tap the initials in the top right to set your name, water goal, sounds, Bible options, chapter language and proxy.

The first online load lets `sw.js` cache the shell, styles, games and crossword dictionary. Each launch requests current files and falls back to the cache on network failure. If you add shell files, update the list and version in `sw.js`. Close older tabs and relaunch after updates. Only chapters you explicitly save are available offline. New daily cards, audio, remote covers, external packs and feeds need a connection.

## Today and Studio

Tap a goal title to edit targets, adjust serving sizes or undo entries. The initial water serving is 16 oz. Use the plus button for quick logs, the progress chart for your review and the balance for Money. Bills due within five days join your pinned releases in Up Next. Money uses your own entries and has no bank connection. Spending caps are planning estimates.

Open Studio from Settings to show, hide, reorder and expand cards. Choose static patterns, borders and type, or match a palette to your own photo. Wallpaper PNG export is separate from the Today layout. When importing a theme, use files from sources you trust. Sandbox unlocks are optional.

The collapsible focus timer keeps an end time across screens. Completion credits a finished work block once. Backgrounded iPhone web apps can be suspended until reopened. Sound effects and the completion chime start off.

## iPhone widgets

1. Open Studio. The **Widgets** list separates the interactive Today cards from seven Scriptable Home Screen widgets. Select a widget above the preview, choose a size and use **Design**, **Images**, and **Style**. **Design** also saves presets and transfers theme JSON.
2. Tap **Install → Copy script**. If clipboard access fails, use **Show code** to select it manually. In Scriptable tap **+**, paste the code, save it as **Daybreak** and run it once. Use your deployed address when creating this script so widget taps open the correct site.
3. Add a Scriptable widget from the iPhone Home Screen. Edit it, choose **Daybreak** and set the Parameter to `clock`, `word`, `verse`, `affirmation`, `art`, `reader` or `stats`. Match the selected size. Repeat for more widgets.
4. Recopy after design changes. **Sync reading & coins to Scriptable** sends a snapshot via a local URL to your script. Confirm there. The browser that opens a Reader link must have the reading history. Safari and installed web apps can have different storage. Use the same context consistently.

iOS controls refresh timing. The clock is a snapshot, effects and GIFs export as stills, and layouts may vary with device size. Daily widgets use their own cache after the export day. The script embeds the chosen widget images and relevant personal data. Exported theme JSON includes original pictures. Keep both private. Photos and offline chapters use IndexedDB. Preferences, bookmarks, logs and feed caches use localStorage. Clearing the browser’s site data removes these local copies. See backup exclusions below.

## Reader sources

Switch among **Weeb Central**, **MangaDex** and **Offline**. The source persists, and each online source has its own bookmarks and progress. Pre-update records are attributed to MangaDex. The Worker origin comes from the proxy URL. MangaDex series with no readable chapters or numbering gaps offer a title search on Weeb Central. A blocked response is shown explicitly.

For chapters you have permission to keep, open a chapter, tap **Save offline**, and leave it open while the counter runs. A completed copy appears in Offline. Open the copy and choose **Remove download** to reclaim space. The browser must allow image fetches and have enough local storage. Browser storage can be evicted. There are no bundled demo chapters.

## Reader and Worker

The default proxy is `https://manga.xdxdxdxd18889.workers.dev/?url=`. Settings edits the prefix stored on this device. The client appends the encoded target URL. The proxy receives the requested series, chapters, pages and some daily lookups. Use a proxy you trust.

**Keep your existing Worker** if these routes work. For a new deployment, the optional Worker in this download can relay the Weeb Central JSON routes to an existing service. Set `WC_ORIGIN` to its trusted HTTPS origin, different from this Worker. It must implement `/wc/search`, `/wc/series`, `/wc/chapters`, `/wc/pages` and `/wc/img`. Without that setting or your own handler, that source returns HTTP 503. This repository does not contain an upstream Weeb Central scraper.

To deploy a separate Worker, follow these steps.

1. In Cloudflare **Workers & Pages**, create a Worker. Open **Edit code**, replace the starter module with the entire contents of `worker/worker.js`, then deploy.
2. Test the Worker URL with `?url=https%3A%2F%2Fapi.mangadex.org%2Fmanga%2Ftag` appended. Expect a JSON response with a data array.
3. Optionally set the Worker environment variable `ALLOWED_ORIGINS` to a comma-separated list of exact origins, such as `https://yourname.github.io,https://daybreak.example`. Leave out trailing slashes and paths. With this option, requests without an allowed Origin, including direct address-bar tests and some widget requests, are rejected. CORS is not authentication. Configure rate limits for a public deployment.
4. In Daybreak Settings, enter the Worker address ending with `/?url=` and save. To change the default for new visitors, edit `DEFAULT_PROXY` in `js/config.js`.

Static hosting does not deploy Worker code. The Worker accepts HTTPS requests to configured hosts, checks redirects and rejects HTML. Custom pack servers need their own CORS headers. Keep API secrets out of this public folder. An upstream failure shows a retry action. Some providers can restrict quotas or pagination depth. Refine results with search and filters if needed.

The Reader loads 24 entries per browse request. Use the horizontal sort and tag lists or jump to a random title. Library and Continue Reading are local. Releases with a matching volume and chapter share a row. Use the group selector to change release. External-only chapters are skipped. Data Saver applies when you open a chapter. In paged mode, tap left or swipe right to advance. A center tap toggles controls in either mode. Reach the end of the final loaded page to mark the chapter read.

The chapter clock counts foreground time while a loaded page is visible, including time spent looking at a stationary page. It pauses during chapter loads, when the app is hidden and on exit. It spans chapter changes, resets when you close the reader, and saves totals about every five seconds and on hide or close. **Today** uses local time. The two totals appear above search.

## Daily picks and movies

Word, Verse and Affirmation come from live services and are saved by local date. In Settings enter your own TMDB API key or read token for movie picks, releases and poster art. This product uses the TMDB API but is not endorsed or certified by TMDB. The credential stays in browser storage on this device. The movie picker skips the previous 30 days of choices. Reroll replaces today's pick.

Pin anime to see the next episode where AniList provides it. Broadcast slots from Jikan are estimates. Schedule caches last six hours. News requires RSS access on your proxy. Some publishers may block photos.

## Arcade

In Pool drag to aim, adjust the strike point for spin, and pull the left power control down to shoot. Slide back up to cancel. Call the last pocket before shooting the eight. Practice is free. Five Letters includes daily and endless puzzles. Stack Sprint has a line target and an endless mode. Blackjack uses play coins only. The crossword and pack games share the same local wallet.

## Catalog plug-ins

Replace `js/games/pack-sources.js` with a trusted ES module exporting the `PACK_SOURCES` array. Each entry has `id, name, description, packCost, accent` and two async methods. `listSets()` returns objects with `id, name, logo, cardCount, packCost`. `openPack(setId)` returns objects with `id, uid, name, number, setId, setName, rarity, tier, holo, priceUsd, coinValue, image, imageLow`. Use a unique uid per copy. Tiers are common, uncommon, rare, ultra and grail. Finishes are none, reverse, holo, rainbow and gold. The included palette catalog uses CSS colors. The standalone recovery snapshot reflects the shipped version. Use the normal modular launch for plug-in edits.

## Supply cards

Open **Settings → Pack sources and local images**. Choose **Supply Local Images** or import a folder where supported. Images are saved to IndexedDB and stay on this device. Alternatively, provide a custom set endpoint and optional detail endpoint and image suffix. Use only materials you have permission to use.

To provide a set alongside the web app, put `set.json` and images in a `cards` folder, and enter `./cards/set.json`. An example set follows.

```json
{"cards":[{"id":"c1","localId":"1","name":"First Light","image":"./first-light.webp"}]}
```

Relative image paths resolve against the set response URL. Leave the suffix blank for complete filenames. If the image field is a directory or base path, use a suffix like `/high.webp`. Omit cards without usable images or identifiers. A detail URL like `./cards/{id}.json` would load `./cards/c1.json` for that card.

```json
{"rarity":"Rare","pricing":{"market":4.75,"currency":"USD"}}
```

For the separate legacy JSON loader, add a key to `PACK_SOURCES` in `js/config.js` with `name`, `setEndpoint`, `cardDetailEndpoint` and `imageSuffix`. Endpoints may be URL strings or functions returning URLs. A detail function receives the card ID. The built-in Color studies and Local images options use special loaders.

## Data and maintenance

**Export your data before moving hosts.** Browser storage is tied to the site and browser profile. Import your JSON from Settings on the new site. The backup includes your profile, preferences, themes, logs, game state, vault records, bookmarks and progress. It excludes local image files, offline pages, temporary feed caches and credentials for TMDB and GitHub. Retain original photos and scans separately. Strip Money Data leaves the Money Hub and spending logs out of a manual export. Other notes could still contain personal details. CSV is available for expenses.

Optional Gist sync uses a GitHub token with Gist read/write permission. Enter it in the app only. Save the Gist ID and passphrase separately. Gist backups include Money data, are encrypted in the browser and cannot be recovered without your passphrase. Pulling a backup replaces local state. Do not commit exports, passwords, tokens or private files to a public repository.

Optional development tests use Node 24. Run `node tests/daybreak.mjs`, `node tests/pass3.mjs` and `node --experimental-vm-modules tests/check.mjs` from the site root. Network tests use fixtures. Keep the dictionary license alongside the word data.

## Arcade and Retro Vault

Open Arcade, choose **Import NES / Retro ROM**, then select one or several uncompressed files you have permission to use. The Vault contains no games or BIOS. Supported file names include .nes and .fds (FCEUmm), .sfc and .smc (Snes9x), .gb, .gbc and .gba (mGBA), and .md, .gen and .bin (Genesis Plus GX). Only Genesis cartridges are supported for .bin. For FDS, attach your own disksys.rom in game details.

Tap the three dots to edit a name or set a cover. A star pins a game to Favorites. Search, category and sorting work across the original games and local cartridges. The storage readout sums the stored game, cover, BIOS, save and thumbnail bytes. It excludes database overhead.

Open a cartridge and tap Play. The sandboxed player fetches Nostalgist.js and its emulator core online. The ROM is passed to the player locally. Use a trusted browser with WebAssembly enabled. Speed and audio behavior vary by device and iOS version. Muted starts without an audio driver. Changing sound takes a temporary snapshot and requires tapping Play again. Layout switches between stacked controls and edge controls when you rotate the phone. Turbo repeats while holding A or B. Standard Bluetooth gamepads are supported where the browser exposes the Gamepad API.

**Saves** has three manual slots per imported game. Use Exit to flush supported in-game battery saves. On iOS, import and play in the same Home Screen installation. Daybreak uses daybreak_roms and daybreak_rom_states in IndexedDB. These files stay out of JSON and Gist backups. Keep original files separately. Removing the app, clearing website data or browser eviction may erase the Vault.
