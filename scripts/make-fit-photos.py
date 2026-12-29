"""Makes the crop, oversize and kids T-shirt photos (and their dye masks) from the one regular photo."""
import sys
import numpy as np
from PIL import Image, ImageFilter

stock, preview = sys.argv[1], sys.argv[2]
photo = np.asarray(Image.open(f'{stock}/tee.webp').convert('RGB'), dtype=np.float32)
mask_img = Image.open(f'{stock}/tee-mask.webp').convert('RGBA')
shirt = np.asarray(mask_img)[..., 3].astype(np.float32) / 255
H, W = shirt.shape
rng = np.random.default_rng(7)

def blur(a, r):
    return np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)

# the bare wall: a smooth surface fitted to the wall well away from the shirt and its shadow
def dilate(a, size):
    return np.asarray(Image.fromarray(((a > 0.05) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(size))) > 0

near = dilate(shirt, 141)
near[0:240, 660:950] = True
yy, xx = np.mgrid[0:H, 0:W]
u, v = xx / W * 2 - 1, yy / H * 2 - 1
basis = np.stack([u ** i * v ** j for i in range(6) for j in range(6 - i)], axis=-1)
far = ~near
fitted = np.empty_like(photo)
for c in range(3):
    coef = np.linalg.lstsq(basis[far][::7], photo[..., c][far][::7], rcond=None)[0]
    fitted[..., c] = basis @ coef
fitted += rng.normal(0, 0.9, (H, W, 1))
# the real wall is kept wherever it is clear of the shirt, blending into the fitted wall around it
# the shirt's own shadow falls to the left and below, so the cleared area reaches further on those sides
hole = dilate(shirt, 101)
for down, left in ((0, 40), (0, 80), (40, 60), (60, 0)):
    hole |= np.roll(np.roll(hole, down, axis=0), -left, axis=1)
hole[0:240, 680:930] = True
feather = blur(hole * 255.0, 24)[..., None] / 255
plate = photo * (1 - feather) + fitted * feather

# the hanger is whatever differs from the bare wall above the collar
diff = np.abs(photo - plate).max(axis=2)
hanger = np.zeros_like(shirt)
hanger[0:240, 680:930] = np.clip((diff[0:240, 680:930] - 10) / 22, 0, 1)
hanger *= 1 - shirt

def sample(a, sx, sy):
    x0 = np.clip(np.floor(sx).astype(int), 0, W - 2)
    y0 = np.clip(np.floor(sy).astype(int), 0, H - 2)
    fx = np.clip(sx - x0, 0, 1)
    fy = np.clip(sy - y0, 0, 1)
    if a.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    top = a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx
    bottom = a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx
    out = top * (1 - fy) + bottom * fy
    inside = (sx >= 0) & (sx <= W - 1) & (sy >= 0) & (sy <= H - 1)
    return np.where(inside[..., None] if a.ndim == 3 else inside, out, 0)

gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)

def crop_fit():
    # a band of the body below the sleeves is taken out, so the real hem and its stitching move up
    return gx, np.where(gy < 610, gy, gy + 245)

def oversize_fit():
    # the collar stays on the hanger while the shoulders, sleeves and body widen and lengthen
    dx = gx - 805
    keep = 115
    sx = 805 + np.sign(dx) * np.where(np.abs(dx) < keep, np.abs(dx), keep + (np.abs(dx) - keep) / 1.16)
    return sx, np.where(gy < 285, gy, 285 + (gy - 285) / 1.055)

def kids_fit():
    # shirt and hanger together, smaller, hanging from the same hook
    return 800 + (gx - 800) / 0.74, 30 + (gy - 30) / 0.74

thumbs = [('regular', photo)]
for name, warp in (('crop', crop_fit), ('oversized', oversize_fit), ('kids', kids_fit)):
    sx, sy = warp()
    body = sample(shirt, sx, sy)
    whole = np.clip(shirt + hanger, 0, 1)
    alpha = sample(whole, sx, sy)
    premultiplied = sample(photo * whole[..., None], sx, sy)
    if name == 'crop':
        # join the chest to the raised hem gradually, matching the light on the two parts column by column
        upper = sample(whole, gx, gy)
        upper_colour = sample(photo * whole[..., None], gx, gy)
        lower = sample(whole, gx, gy + 245)
        lower_colour = sample(photo * whole[..., None], gx, gy + 245)
        above = (photo * shirt[..., None])[540:600].sum(axis=0) / np.maximum(shirt[540:600].sum(axis=0), 1)[..., None]
        below = (photo * shirt[..., None])[785:845].sum(axis=0) / np.maximum(shirt[785:845].sum(axis=0), 1)[..., None]
        gain = np.where(below > 1, np.clip(above / np.maximum(below, 1), 0.94, 1.06), 1)
        gain = np.stack([np.convolve(gain[:, c], np.ones(21) / 21, mode='same') for c in range(3)], axis=-1)
        fade = np.clip((720 - gy) / 100, 0, 1)
        lower_colour = lower_colour * (1 + (gain[None, :, :] - 1) * fade[..., None])
        t = np.clip((gy - 590) / 80, 0, 1)
        t = t * t * (3 - 2 * t)
        alpha = upper * (1 - t) + lower * t
        premultiplied = upper_colour * (1 - t[..., None]) + lower_colour * t[..., None]
        body = sample(shirt, gx, gy) * (1 - t) + sample(shirt, gx, gy + 245) * t
    colour = premultiplied / np.maximum(alpha, 1e-3)[..., None]
    shade = blur(np.roll(np.roll(body * 255, 12, axis=0), -16, axis=1), 16) / 255
    wall = plate * (1 - 0.11 * shade[..., None])
    out = wall * (1 - alpha[..., None]) + colour * alpha[..., None]
    out = np.clip(out, 0, 255)
    Image.fromarray(out.astype(np.uint8)).save(f'{stock}/tee-{name}.webp', quality=86, method=6)
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = np.clip(body * 255, 0, 255).astype(np.uint8)
    Image.fromarray(rgba).save(f'{stock}/tee-{name}-mask.webp', lossless=True, method=6)
    thumbs.append((name, out))

sheet = Image.new('RGB', (1600, 1600), 'white')
for i, (_, img) in enumerate(thumbs):
    tile = Image.fromarray(img.astype(np.uint8)).crop((267, 0, 1334, 1067)).resize((800, 800), Image.LANCZOS)
    sheet.paste(tile, ((i % 2) * 800, (i // 2) * 800))
sheet.save(preview)
