#!/usr/bin/env python3
"""Depth maps shown when hovering the news card and the lab photos on the home page.

Runs Depth Anything V2 (Large) on the images of data/news.js (`image`) and data/photos.js and
writes a coloured map for each one to assets/img/depth/<name>.jpg (near = red, far = blue,
the Spectral palette). Images that already have a map are skipped unless --all is given.

    ~/torch-3070/bin/python tools/depth_maps.py --da2 ~/Desktop/Projects/Depth-Anything-V2 [--all]

Needs torch, opencv-python, matplotlib and a checkout of Depth-Anything-V2 with
checkpoints/depth_anything_v2_vitl.pth.
"""
import argparse, os, re, sys
import cv2, matplotlib, numpy as np, torch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--da2", required=True, help="path of the Depth-Anything-V2 checkout")
ap.add_argument("--all", action="store_true", help="recompute existing maps too")
args = ap.parse_args()

sys.path.insert(0, args.da2)
from depth_anything_v2.dpt import DepthAnythingV2  # noqa: E402

imgs = re.findall(r'image:\s*"([^"]+)"', open(os.path.join(ROOT, "data/news.js")).read())
imgs += re.findall(r'"(assets/img/hero/[^"]+)"', open(os.path.join(ROOT, "data/photos.js")).read())
imgs = list(dict.fromkeys(imgs))
out_dir = os.path.join(ROOT, "assets/img/depth")
os.makedirs(out_dir, exist_ok=True)
name = lambda p: os.path.splitext(os.path.basename(p))[0] + ".jpg"
todo = [p for p in imgs if args.all or not os.path.exists(os.path.join(out_dir, name(p)))]
if not todo:
    sys.exit("all depth maps are up to date")

model = DepthAnythingV2(encoder="vitl", features=256, out_channels=[256, 512, 1024, 1024])
model.load_state_dict(torch.load(os.path.join(args.da2, "checkpoints/depth_anything_v2_vitl.pth"), map_location="cpu"))
model = model.to("cuda" if torch.cuda.is_available() else "cpu").eval()
cmap = matplotlib.colormaps["Spectral"]

for p in todo:
    img = cv2.imread(os.path.join(ROOT, p))
    if img is None:
        print("skip", p); continue
    d = -model.infer_image(img, 518)                       # relative inverse depth -> near = low
    d = (d - d.min()) / (d.max() - d.min() + 1e-8)
    col = (cmap(d)[:, :, :3][:, :, ::-1] * 255).astype(np.uint8)
    h, w = col.shape[:2]; s = 1000 / max(h, w)
    if s < 1:
        col = cv2.resize(col, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(out_dir, name(p)), col, [cv2.IMWRITE_JPEG_QUALITY, 78])
    print("ok", p)
