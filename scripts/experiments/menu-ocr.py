"""Local-only OCR benchmark; not imported by the application.

Install rapidocr==3.10.1 and onnxruntime==1.32.0 in a temporary Python 3.13
virtualenv. First run downloads public models; the input image stays local.
"""

import argparse
import json
import time
from pathlib import Path

from rapidocr import ModelType, OCRVersion, RapidOCR


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model", choices=["mobile", "server"], default="mobile")
    args = parser.parse_args()
    if not args.image.is_file():
        parser.error("image must be a local file")
    if args.image.resolve() == args.output.resolve():
        parser.error("output must not overwrite the image")
    model = ModelType.MOBILE if args.model == "mobile" else ModelType.SERVER
    start = time.perf_counter()
    engine = RapidOCR(params={
        "Det.ocr_version": OCRVersion.PPOCRV5,
        "Det.model_type": model,
        "Rec.ocr_version": OCRVersion.PPOCRV5,
        "Rec.model_type": model,
    })
    result = engine(str(args.image))
    lines = []
    if result.txts is not None:
        for text, score, box in zip(result.txts, result.scores, result.boxes):
            xs, ys = [float(p[0]) for p in box], [float(p[1]) for p in box]
            lines.append({
                "text": text,
                "confidence": float(score) * 100,
                "bbox": {"x0": min(xs), "y0": min(ys), "x1": max(xs), "y1": max(ys)},
            })
    output = {
        "model": f"PP-OCRv5 {args.model}",
        "secondsIncludingInitialization": time.perf_counter() - start,
        "lines": lines,
    }
    args.output.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(lines)} text regions; {output['secondsIncludingInitialization']:.2f}s")


if __name__ == "__main__":
    main()
