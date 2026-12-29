# Photo credits

The blank products in the "Wear it" preview are free stock photographs from Unsplash,
used under the [Unsplash License](https://unsplash.com/license) (free for commercial use, no credit required).
Credit is given anyway.

| File | Photo | Photographer |
| --- | --- | --- |
| tee.webp | [A plain white t-shirt hangs on a wooden hanger](https://unsplash.com/photos/a-plain-white-t-shirt-hangs-on-a-wooden-hanger-8ACmRoleM24) | Avtar Singh |
| hoodie.webp | [White hoodie and distressed jeans](https://unsplash.com/photos/white-hoodie-and-distressed-jeans-kJXGTOY1wLQ) | Mediamodifier |

Photos are downloaded at 1600px wide. The sketches are printed onto them in `src/mockup.ts`.

The crop, oversize and kids T-shirts (`tee-crop`, `tee-oversized`, `tee-kids` and their masks) are reshaped from
`tee.webp` with `python3 scripts/make-fit-photos.py public/stock <preview.png>`.
