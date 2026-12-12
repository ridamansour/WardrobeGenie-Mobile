#!/usr/bin/env python3
"""
Turn the Fashionpedia detector into something a phone can run.

`valentinafeve/yolos-fashionpedia` ships as a 123 MB PyTorch pickle, which is
three things a phone cannot use: a pickle (arbitrary code at load time), fp32
(four times the weights it needs), and PyTorch (not on the device). This script
produces an int8 ONNX graph of about a third the size that ONNX Runtime Mobile
loads directly.

    python3 scripts/export-detector.py

It writes two files next to each other:

    assets/models/fashionpedia.onnx    the quantised graph
    assets/models/fashionpedia.json    labels, input size, normalisation

The JSON is what the app reads, so the TypeScript side never hardcodes a label
list or a mean/std that could drift from the weights it is running.

Run it once. The output is committed, so a checkout needs neither Python nor
the 123 MB download.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

MODEL_ID = "valentinafeve/yolos-fashionpedia"

# The size the checkpoint was configured for. Keeping it means the position
# embeddings are used as trained rather than interpolated, and a photograph of
# a garment is portrait anyway.
INPUT_HEIGHT = 512
INPUT_WIDTH = 864

OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "models"
ONNX_PATH = OUT_DIR / "fashionpedia.onnx"
META_PATH = OUT_DIR / "fashionpedia.json"

# Fashionpedia's 46 classes split cleanly in two: 0-26 are whole garments, and
# 27-45 are *parts* of one — a sleeve, a pocket, a zipper. The app already
# models that distinction (GarmentTypeId vs GarmentPartId), so the split is
# recorded here rather than being rediscovered at runtime.
FIRST_PART_INDEX = 27


def main() -> int:
    try:
        import torch
        from transformers import AutoImageProcessor, AutoModelForObjectDetection
    except ImportError as error:
        print(f"Missing a Python package: {error}", file=sys.stderr)
        print("  pip install torch transformers onnx onnxruntime", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Fetching {MODEL_ID} …")
    model = AutoModelForObjectDetection.from_pretrained(MODEL_ID)
    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model.eval()

    labels = [model.config.id2label[i] for i in range(len(model.config.id2label))]
    print(f"  {len(labels)} classes, {sum(p.numel() for p in model.parameters()) / 1e6:.1f}M parameters")

    fp32_path = OUT_DIR / "fashionpedia.fp32.onnx"
    example = torch.randn(1, 3, INPUT_HEIGHT, INPUT_WIDTH)

    print(f"Exporting to ONNX at {INPUT_HEIGHT}×{INPUT_WIDTH} …")
    with torch.no_grad():
        torch.onnx.export(
            model,
            (example,),
            str(fp32_path),
            input_names=["pixel_values"],
            # `logits` is [1, 100, 47] — 46 classes plus DETR's "no object"
            # slot. `pred_boxes` is [1, 100, 4] as centre-x, centre-y, width,
            # height, each 0-1 relative to the input.
            output_names=["logits", "pred_boxes"],
            opset_version=17,
            do_constant_folding=True,
            dynamo=False,
        )

    print("Quantising to int8 …")
    try:
        from onnxruntime.quantization import QuantType, quantize_dynamic

        quantize_dynamic(
            model_input=str(fp32_path),
            model_output=str(ONNX_PATH),
            weight_type=QuantType.QUInt8,
        )
        fp32_path.unlink()
    except Exception as error:  # noqa: BLE001 - any failure here is recoverable
        # An un-quantised model is three times the size but still correct, so a
        # quantiser that cannot handle this graph is a size problem, not a
        # blocker. Say so loudly rather than failing the export.
        print(f"  quantisation failed ({error}); keeping the fp32 graph", file=sys.stderr)
        shutil.move(str(fp32_path), str(ONNX_PATH))

    size_mb = ONNX_PATH.stat().st_size / 1e6

    meta = {
        "_comment": (
            "Written by scripts/export-detector.py. Do not edit by hand: the "
            "labels and normalisation must match the weights beside it."
        ),
        "modelId": MODEL_ID,
        "license": "MIT",
        "inputHeight": INPUT_HEIGHT,
        "inputWidth": INPUT_WIDTH,
        # ImageNet statistics, from the checkpoint's own preprocessor config.
        "mean": processor.image_mean,
        "std": processor.image_std,
        "labels": labels,
        "firstPartIndex": FIRST_PART_INDEX,
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")

    print(f"\nWrote {ONNX_PATH.name} ({size_mb:.1f} MB) and {META_PATH.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
