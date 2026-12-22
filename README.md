# A Cat Working the Night Shift at a Convenience Store: One Image

[![make.fun bounty](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5?utm_source=github&utm_medium=readme&utm_campaign=u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)
[![rank](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/nguyenhuong74/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/rank.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5?utm_source=github&utm_medium=readme&utm_campaign=u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)
[![reward](https://make.fun/badge/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/nguyenhuong74/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5/reward.svg)](https://make.fun/bounty/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5?utm_source=github&utm_medium=readme&utm_campaign=u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)

Miso the orange tabby is working the night shift at Meow Mart. It is
3:00 AM on the register, the moon is up outside the window, the OPEN 24H
sign is glowing, and Miso — tiny uniform cap, bow tie, name tag and all —
is yawning behind the checkout counter with one paw parked on the
barcode scanner, beaming a tuna can. Snack shelves line the wall behind,
Zzz drift past one ear, and the counter sign states store policy:
NO REFUNDS. ONLY NAPS.

## How it works

`main.ts` is a dependency-free Node 22 program that draws the whole
1024x1024 picture in code — no external assets. Shapes (ellipses,
rounded rectangles, polygons, thick curves) are rasterised into an RGBA
pixel buffer at 2x resolution and downsampled for smooth edges; all text
uses a hand-drawn 5x7 bitmap font; the PNG is encoded with `node:zlib`
deflate plus a hand-implemented CRC32. The output is deterministic:
identical bytes on every run. Header comments in `main.ts` list the three
candidate compositions considered and a self-review of the chosen one.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out-cat node main.ts
# writes /tmp/out-cat/entry.png (1024x1024)
```

Requires Node 22.18 or later (which runs TypeScript directly); no
dependencies to install. Without `MAKEFUN_OUTPUT_DIR`, it writes to
`/output/entry.png`.

## License

MIT — see [LICENSE](LICENSE).

Built for [make.fun](https://make.fun/?ref=6nfavmbn) — join with referral `ref=6nfavmbn`.
