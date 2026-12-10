# Besitos website

Use Node.js 24 or later. Run these commands from `website/`.

```sh
npm ci
npm run dev
```

Open the local URL with the `/besitos/` path.
Run `npm run build` to generate the site and check internal links.
Run `npm run preview` to serve the production build.
After building, run `npx playwright install chromium` and `npm test` to check the browser interactions.

## Content

Edit the homepage in `src/pages/index.astro`. Edit the guides in [the documentation directory](../.github/docs/).
The build generates one static page per guide. The guide index groups pages by topic.

## GitHub Pages

Select **Settings → Pages → Build and deployment → Source → GitHub Actions**.
Push website or guide changes to `main`. The **Documentation website** workflow builds and deploys `dist/`.
You can also run the workflow manually on `main`. Pull requests run the build, link checks, and browser tests.
The deployed address is <https://hallojoe.github.io/besitos/>.
