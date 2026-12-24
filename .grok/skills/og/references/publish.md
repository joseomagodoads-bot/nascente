# Publishing a share card

From the repository root, prepare a 1200 × 630 JPEG card and, when used, a 1200 × 264 JPEG banner. Match the game's artwork and check the crop at phone width. Strip private metadata. Use the staging paths below on the same filesystem as their destinations. Verify the file formats and dimensions before the rename so a failed export leaves the previous files intact.

```sh
node scripts/write-atomic.mjs .grok/og.jpg.tmp public/og.jpg
node scripts/write-atomic.mjs .grok/x-banner.jpg.tmp public/x-banner.jpg
```

Keep the game title and `x:game` type in the JSON record. Use `custom` for the card only after its asset exists. Only set the banner field when the image is ready. Publish the record last.

```sh
node scripts/write-atomic.mjs .grok/site.json.tmp src/lib/og/site.json
```
