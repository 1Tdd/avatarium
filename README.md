<p align="center">
  <a href="https://avatars.italianodoc.eu"><img src="public/og-image.png" alt="Avatarium: 361 packs, 7,624 avatars" width="720"></a>
</p>

<h1 align="center">Avatarium</h1>

<p align="center">
  An unofficial community library of profile pictures for Jellyfin apps.<br>
  <a href="https://avatars.italianodoc.eu"><strong>Open the library</strong></a>
  ·
  <a href="https://avatars.italianodoc.eu/guide">Installation guide</a>
  ·
  <a href="https://avatars.italianodoc.eu/request">Request a pack</a>
</p>

---

## What you get

- **361 packs, 7,624 avatars**, 1,670 of them animated, from thirteen platforms: Netflix, Crunchyroll, Prime Video, Disney Plus, HBO Max, Apple TV, PlayStation, Steam, Rockstar Games and more.
- **Search by character, from any page.** Press `/` or `Ctrl K`, type a name and jump straight to that picture, whichever pack it is in. Spelling, hyphens and other known titles are forgiven.
- **Take only what you want.** Collect packs in a selection and download them as one ZIP, already laid out the way your Jellyfin app expects. Or copy the whole library to your pCloud in one step.
- **Browse pack by pack or face by face.** Filter single avatars by platform, category, picture size or animation.
- **Build a pack of your own.** Pick single avatars from any pack, give the pack a name, and the website puts the ZIP together in your browser. Share it with a link.
- **Try before you download.** Put up to five avatars on a preview of your Jellyfin app's "Who's Watching" screen, or let the website make a set from one show, a different character for everybody.
- **No special app needed.** A page explains how to change your picture in [Jellyfin itself](https://avatars.italianodoc.eu/jellyfin), and how to give every user a gallery with the GetAvatar plugin.
- **Know what is new.** Packs and changes by date, [on a page](https://avatars.italianodoc.eu/new) and as an [RSS feed](https://avatars.italianodoc.eu/feed.xml).
- **A guide that follows the app.** Seven short chapters, from saving the files to choosing a profile picture, with a troubleshooting page for when something does not load.

## How it works

The website is only a catalog: it keeps nothing but small cover pictures. Thumbnails, manifests and ZIP files are served by a public pCloud share, and your Jellyfin app reads the packs from your own storage over WebDAV.

```
this website ──▶ pCloud share ──▶ your storage (pCloud or any WebDAV) ──▶ your app
   browse           download              keep the files                 add packs
```

It never asks for a password, and it has no accounts, analytics or advertising. Your selection and your preview stay in your browser. See [privacy and removal requests](https://avatars.italianodoc.eu/privacy).

## Requests and corrections

Missing a show? A wrong name or a broken picture? Use the [request page](https://avatars.italianodoc.eu/request) or [open an issue](../../issues/new/choose). The request page checks whether the pack already exists and fills in the issue for you. No GitHub account? Write to avatars@italianodoc.eu.

Trouble connecting your Jellyfin app to pCloud is usually solved by the [help page](https://avatars.italianodoc.eu/help).

## Project structure

| Path | Contents |
| --- | --- |
| `src/pages` | One file per page: packs, avatars, pack, selection, preview, guide, help, what's new |
| `src/components` | Shared pieces: layout, thumbnails and lightbox, pack cards, phone illustrations |
| `src/lib` | pCloud addresses, search, selection, own packs, share links, preview profiles |
| `src/content` | The text of the guide and the help page, and the notes of "What's new" (`news.json`) |
| `public/data` | The catalog, generated; do not edit by hand |
| `scripts` | Catalog refresh, pack categories, link-preview images, the moving avatars of the home page, page prerendering |
| `audit` | The source listing the catalog is built and tested from |

Built with React, TypeScript and Vite.

## Disclaimer

This project is not affiliated with, endorsed by or operated by Jellyfin, pCloud or the owners of any depicted characters. Artwork and trademarks belong to their respective owners. If you own some of this artwork and want it removed, see [removal requests](https://avatars.italianodoc.eu/privacy#removal) or write to avatars@italianodoc.eu.
