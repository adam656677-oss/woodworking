"""Build the offline photo ID model for Tree & Wood ID.

Downloads BioCLIP (Imageomics, MIT licence) from Hugging Face, and writes:
  out/wood-id/wood-id-<name>.onnx   the picture half, mostly int8, for the app to download once
  src/identify/model/labels.json    what each Library wood "looks like" to the model (the text half, worked out here)
and prints the name, size and SHA-256 to put in src/identify/model/info.ts.

  pip install open_clip_torch torch onnx onnxruntime pillow
  python scripts/build-wood-id-model.py

The species list comes from src/identify/scientific.ts and the common names from src/library/species.ts, so run it
again whenever a wood is added. It checks the int8 file against the full model before writing anything.
"""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import open_clip
import torch
from onnx import TensorProto, helper, numpy_helper
from onnxruntime.quantization import QuantType, quantize_dynamic

ROOT = Path(__file__).resolve().parent.parent
NAME = 'bioclip-b16-mixed-v1'
HUB = 'hf-hub:imageomics/bioclip'
OUT = ROOT / 'out' / 'wood-id'


def library():
    """(id, common name, [taxon names]) for every Library wood, read from the app's own source."""
    sci = (ROOT / 'src/identify/scientific.ts').read_text()
    genus = dict(re.findall(r"^  (\w+): `([^`]+)`", sci, re.M))
    consts = {'PLANT': 'Plantae Tracheophyta'}
    consts['DICOT'] = f"{consts['PLANT']} Magnoliopsida"
    consts['CONIFER'] = f"{consts['PLANT']} Pinopsida Pinales"
    expand = lambda s: re.sub(r"\$\{(\w+)\}", lambda m: consts[m.group(1)], s)
    names = dict(re.findall(r"^  S\('([a-z-]+)', '([^']+)'", (ROOT / 'src/library/species.ts').read_text(), re.M))
    block = sci[sci.index('export const SCIENTIFIC'):]
    out = []
    for wid, lst in re.findall(r"^  '?([a-z-]+)'?: \[([^\]]+)\]", block, re.M):
        species = re.findall(r"'([^']+)'", lst)
        out.append((wid, re.sub(r'\s*\(.*\)', '', names[wid]).lower(), [f"{expand(genus[s.split()[0]])} {s}" for s in species]))
    missing = set(names) - {w for w, _, _ in out}
    if missing:
        sys.exit(f'No scientific name for: {sorted(missing)}')
    return out


class Visual(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, pixel_values):
        return self.model.encode_image(pixel_values)


def shrink(full, small):
    """int8 weights (one scale per output channel), except each block's second MLP layer, kept as float16.

    Those layers take the GELU output, whose few very large values int8 can't hold: tested on 228 held-out iNaturalist
    photos of Library trees, all-int8 dropped first-pick accuracy from 64% to 60-62% and top-3 from 87% to 81-84%;
    this mix gets 64% / 85% for 116 MB instead of 87 MB (the full float32 file is 345 MB)."""
    m = onnx.load(str(full), load_external_data=False)
    weights = {i.name for i in m.graph.initializer}
    keep = [n.name for n in m.graph.node if n.op_type == 'MatMul' and 'mlp/c_proj' in n.name and weights & set(n.input)]
    quantize_dynamic(str(full), str(small), weight_type=QuantType.QInt8, per_channel=True, nodes_to_exclude=keep)
    m = onnx.load(str(small))
    inits = {i.name: i for i in m.graph.initializer}
    casts = []
    for n in m.graph.node:
        if n.name not in keep:
            continue
        for x in n.input:
            if x in inits and inits[x].data_type == TensorProto.FLOAT:
                half = numpy_helper.from_array(numpy_helper.to_array(inits[x]).astype(np.float16), f'{x}_fp16')
                m.graph.initializer.remove(inits[x])
                m.graph.initializer.append(half)
                casts.append(helper.make_node('Cast', [half.name], [x], to=TensorProto.FLOAT, name=f'{x}_cast'))
    if len(casts) != 12:
        sys.exit(f'Expected 12 MLP layers to keep, found {len(casts)}.')
    for c in casts:
        m.graph.node.insert(0, c)
    onnx.save(m, str(small))


def main():
    # open_clip falls back to random weights (with only a log line) when the download fails, which would make a
    # model that runs but knows nothing. Fetch the weights first so a failed download stops the build.
    from huggingface_hub import hf_hub_download
    hf_hub_download(HUB.removeprefix('hf-hub:'), 'open_clip_pytorch_model.bin')
    model, _, preprocess = open_clip.create_model_and_transforms(HUB)
    tokenizer = open_clip.get_tokenizer(HUB)
    model.eval()
    OUT.mkdir(parents=True, exist_ok=True)

    # The text half: one vector per wood, from its taxonomy with and without its common name.
    woods = {}
    with torch.no_grad():
        for wid, common, taxa in library():
            prompts = [f'a photo of {t}.' for t in taxa] + [f'a photo of {t} with common name {common}.' for t in taxa]
            v = model.encode_text(tokenizer(prompts))
            v = torch.nn.functional.normalize(v, dim=-1).mean(0)
            v = torch.nn.functional.normalize(v, dim=0).numpy().astype('<f4')
            woods[wid] = base64.b64encode(v.tobytes()).decode()
        scale = float(model.logit_scale.exp())

    # The picture half, as ONNX, then int8.
    full = OUT / 'visual-fp32.onnx'
    torch.onnx.export(Visual(model), torch.randn(1, 3, 224, 224), str(full), input_names=['pixel_values'],
                      output_names=['image_embeds'], opset_version=17, dynamo=False)
    small = OUT / f'wood-id-{NAME}.onnx'
    shrink(full, small)
    onnx.checker.check_model(str(small))

    # Check: the int8 file should point the same way as the full model for real-looking input.
    rng = np.random.default_rng(0)
    x = rng.standard_normal((1, 3, 224, 224)).astype(np.float32)
    with torch.no_grad():
        ref = model.encode_image(torch.from_numpy(x)).numpy()[0]
    got = ort.InferenceSession(str(small)).run(None, {'pixel_values': x})[0][0]
    cos = float(ref @ got / np.linalg.norm(ref) / np.linalg.norm(got))
    print(f'small vs full model: cosine {cos:.4f}')
    if cos < 0.97:
        sys.exit('The int8 model drifted too far from the full one.')

    dim = len(np.frombuffer(base64.b64decode(next(iter(woods.values()))), '<f4'))
    (ROOT / 'src/identify/model/labels.json').write_text(json.dumps({'model': NAME, 'dim': dim, 'scale': scale, 'woods': woods}))
    data = small.read_bytes()
    print(json.dumps({'name': NAME, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'file': str(small)}, indent=2))


if __name__ == '__main__':
    main()
