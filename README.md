# chambaz.tech - portfolio & writing

A static site built with [**Russet**](https://github.com/chambaz/russet) and Tailwind CSS v4. Russet compiles Markdown and MiniJinja templates into HTML. Small browser scripts handle the theme preference and mobile menu. A client-side Three.js scene renders the hero’s Game of Life. All content and navigation work without JavaScript.

## Setup

Install [Rust](https://rustup.rs/) 1.99 or later, Git, and Node.js 22.13 or later. Node builds the assets and runs the browser checks. The published site needs only a static file server.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Development includes drafts. CSS and scene JavaScript rebuild on changes. Russet reloads views and Markdown in debug mode. Restart after changing Rust code or the site URL and feed settings.

```sh
npm run preview # Preview without drafts
npm run build   # Production HTML and assets in _site/
npm run check   # Validate Markdown and links
npm run lint
npx playwright install chromium
npm test
```

## Write an essay

Create `content/writing/my-essay/index.md`:

```markdown
+++
title = "My essay"
description = "A short description for the writing index and search engines."
date = 2026-11-09
draft = true
+++

Write your essay here.

## A section

Markdown becomes HTML at build time.
```

Preview at `/writing/my-essay/`. Put images beside `index.md` and reference them as `![A useful description](image.jpg)`. Link to another essay with `[Link text](/writing/my-essay/)` so Russet can validate the link.

Set `draft = false` to publish. Production builds exclude drafts from article pages, the writing index, feeds, and sitemap. The supplied `first-essay` draft demonstrates formatting. Replace or delete it. It is not a published essay.

Writing currently has a coming-soon state on the homepage and in navigation. Set `writing_coming_soon = false` under `[extra]` in `data/site.toml` when ready to show the latest articles and restore the navigation link. This setting does not change article draft status or disable direct article URLs.

The writing index sorts by date, with ten essays per page. Dates are required. Set `draft = true` for unpublished work. Future dates are also excluded until a rebuild on or after that date. Russet creates Atom feeds at `/atom.xml` and `/writing/atom.xml` with the latest 20 published essays and a sitemap at `/sitemap.xml`.

## Edit the site

- `data/portfolio.toml`: biography, projects, and social URLs. Project website URLs are optional.
- `data/site.toml`: domain, metadata, navigation, and writing visibility.
- `content/writing/_index.md`: writing index title and description. Russet uses these for the page and its social metadata.
- `src/main.rs`: routes, Markdown settings, feed configuration and pagination.
- `resources/views/index.html`: homepage layout.
- `resources/views/writing/`: writing index and article layouts.
- `resources/views/partials/`: shared header, footer, and hero simulation markup.
- `styles/site.css`: Tailwind source, theme tokens, fonts, and Markdown typography.
- `public/js/`: theme and menu behavior.
- `scripts/life/`: simulation rules, interaction state, and Three.js rendering.

Fonts load from Google Fonts, with local fallback fonts. Code blocks use the site's light and dark theme colours. The saved theme follows the same preference key as the previous site. Generated CSS, JavaScript bundles, and HTML are ignored by Git. Run `npm run assets` before invoking Cargo directly. `Cargo.toml` pins [Russet 0.2.0](https://crates.io/crates/russet/0.2.0) with default features disabled. Commit `Cargo.lock` when updating it.

## Game of Life

The hero is an interactive Conway’s Game of Life board rendered with Three.js. Draw cells or choose Random seed to start, then drag to rotate the view. It runs entirely in the browser, supports touch and keyboard input, respects reduced motion, and falls back to a static grid when JavaScript or WebGL is unavailable.

- `scripts/life/engine.js`: simulation rules and seeding.
- `scripts/life/index.js`: simulation timing and interaction state.
- `scripts/life/scene.js`: 3D rendering, camera, and input handling.

Run `npm run js` to bundle the code; Russet copies the assets into the static site.

## Publish

The environment variable `APP_URL` overrides the configured origin. Confirm `base_url` in `data/site.toml` (currently `https://www.chambaz.tech`). Run `npm ci` and `npm run build`, then publish `_site/` (omit the internal `.russet-manifest.json`) to any static host. Configure the host to serve `404.html` for missing pages. No application server is needed.

Railway builds the root `Dockerfile` on pushes to `main`. Separate Node.js and Rust stages build the assets and static pages. The runtime uses Caddy to serve only the generated files. Caddy listens on Railway's `PORT` (8080 locally), serves the custom 404 page, and redirects `chambaz.tech` to `www.chambaz.tech`. Railway handles HTTPS.

To test the container locally, run `docker build -t chambaz-tech .`, then `docker run --rm -p 8080:8080 chambaz-tech` and open http://localhost:8080.

## License

The site's code and technical documentation are licensed under the [MIT License](LICENSE). You can use, modify, and redistribute them, including for commercial projects, provided you retain the copyright and license notice.

Personal writing and site copy, personal images, and branding are excluded from the MIT license. All rights to those materials are reserved unless stated otherwise. Replace them with your own when adapting the site.

Third-party code and assets retain their original licenses. Bundled asset notices are in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt).

This is my personal site. Feel free to fork and adapt the code. Contributions are not solicited.
