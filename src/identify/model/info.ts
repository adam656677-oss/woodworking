// The offline photo model: BioCLIP's image half (Imageomics, MIT licence), turned into a small ONNX file the app
// downloads once and keeps. The text half isn't needed on the device: scripts/build-wood-id-model.py works out
// what each Library wood "looks like" to the model ahead of time and writes it to labels.json beside this file.
// The download is checked against its SHA-256 before it is kept, so a broken or changed file is never used.

export type WoodModelInfo = {
  /** Matches labels.json's "model", so a download only pairs with the labels made for it. */
  name: string
  /** Where to fetch it, tried in order. */
  urls: string[]
  sha256: string
  bytes: number
  /** Input picture size and the colour normalisation the model was trained with (OpenAI CLIP's). */
  size: number
  mean: [number, number, number]
  std: [number, number, number]
}

export const WOOD_MODEL: WoodModelInfo = {
  name: 'bioclip-b16-mixed-v1',
  urls: ['https://huggingface.co/adam6566/aa-wood-id/resolve/main/wood-id-bioclip-b16-mixed-v1.onnx'],
  sha256: '1a4fc6a0dbfd03407ebb8c7154914cbb7f7e3919f9221fe39b32e158d71caef7',
  bytes: 115940819,
  size: 224,
  mean: [0.48145466, 0.4578275, 0.40821073],
  std: [0.26862954, 0.26130258, 0.27577711]
}

/** The model's file name on disk or in the browser's cache. */
export const modelFile = (m: WoodModelInfo = WOOD_MODEL) => `wood-id-${m.name}.onnx`
