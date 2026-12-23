# Unfold: a plain, werc-style side of the site

## Why

The cube only has room for a few links. The unfolded site holds the same sections with more to say, and later blog posts, in the plain HTML look of https://werc.cat-v.org.

## Goals

- Looks like werc as it is: top link bar, title with italic subtitle, left sidebar (`›` links, `»` for the current page, subpages indented), article, footer.
- Works without JavaScript, and is what visitors without JavaScript get by default.
- Works on phones.
- Dark mode follows the light switch on the cube.
- A new page or post is one new `.md` or `.html` file.

## Non-goals

- No search, comments, login, tags, feeds or drafts.
- No second light switch on the unfolded pages.
- No visual polish beyond werc: no custom fonts, shadows or motion.

## Where it lives

The mode has no address of its own.

- **Home:** part of `index.html`. A second `[ ]` under the light switch shows `[ unfold ]` on hover and links to `#unfold`, which hides the cube and shows the plain home.
- **Other pages:** at the root, for example `/contact.html`, `/posts.html` and `/posts/<name>.html`. The toybox page is `/toys.html`, because `/toybox.html` already exists.
- **Why `.html`:** the server currently answers every address that is not an exact file, folders included, with the home page. Plain file names work with or without that rule.
- **Without JavaScript:** a `<noscript>` style in `index.html` shows the plain home at `/`. The `cube` link (`#cube`) still opens the cube. There is no redirect.

## How it is built

- Sources are in `pages/`. `pages/index.md` is the home page.
- Folders nest to any depth, as in werc. `pages/download/` becomes `/download.html`, with its contents under `/download/`.
- A folder's page is the file named like the folder, for example `pages/downloads/downloads.md`, or its `index.md`. `.html` works too. Without one, it lists its pages, subfolders and files.
- The sidebar shows names, with folders as `name/`, and opens only the folders on the way to the current page.
- A page named `YYYY-MM-DD-name.md` is listed by date, newest first, and the date stays out of its address. Posts are such pages in `pages/posts/`.
- Pages link to each other by source file, for example `[cv](../cv.md)`. A link to a missing `.md` file stops the build.
- Any other file in `pages/` is copied as it is.
- `scripts/build.mjs` wraps each source in the shared header, sidebar and footer, and generates `/sitemap.html`. It also fills the plain home into `index.html`.
- A page's title is its first `<h1>`.
- `marked` converts Markdown. It is a build-time dependency only, pinned to an exact version. The deploy workflow installs it with `npm ci`.

## Look

- `flat.css` follows werc's 11-line stylesheet, which is public domain. All rules sit under one `.flat` wrapper, so they cannot touch the cube.
- The font is werc's non-standard `sans`, with `sans-serif` as the fallback for systems that don't know it.
- Colours are the browser's own light and dark defaults, through `color-scheme`.
- Phones get one column: header, sidebar, article, footer, with taller sidebar links.
- A skip link appears on keyboard focus.
- The footer has the email address. Werc's search box and "Powered by werc" are left out.

## Content

Contact, elsewhere and toybox are filled from what the cube already says. The CV page has the text of `cv.pdf`, without the phone number, because the repository is public. It has to be updated by hand when the PDF changes. The about page waits for text from Vuk. No placeholder pages ship.

## Approaches considered

1. **Markdown and HTML built on push (chosen).** One file per post, one build dependency.
2. **HTML only, built on push.** No dependency, but posts need hand-written tags.
3. **Assembled by the server with PHP or Apache includes.** Closest to werc, but ties the site to the host and still needs a Markdown parser.

For the address, `/serious/` and `/flat/` were both rejected. Hiding the mode inside the home page also avoids a redirect that would have locked visitors without JavaScript out of the cube.

## Delivery

Work happens on the `unfold` branch. Nothing is deployed until it is merged to `main`.
