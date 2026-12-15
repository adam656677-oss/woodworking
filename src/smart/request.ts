// What the online Smart Helpers send to Anthropic's Claude service and how their answers are read. Shared by the
// desktop app (where the request is made by the app's main part, with the stored key) and the web version.

export const DEFAULT_MODEL = 'claude-sonnet-5-5'

export type Task =
  | { task: 'photoPlan'; image: string; known: string; sketch?: boolean }
  | { task: 'woodId'; image: string }
  | { task: 'treeId'; mode: 'tree' | 'board'; photos: { part: string; image: string }[]; answers: string; woods: string }
  | { task: 'describe'; text: string; templates: string }
  | { task: 'chat'; text: string; design: string; templates: string; species: string; history: { from: 'user' | 'helper'; text: string }[] }

const SPACE = 'Inches. World axes: x left→right, y front→back, z up; x, y, z are the part\'s lowest corner. Each part has width, length and thickness (thickness is the smallest), and "lies": one of flat-x (lying flat, length along x), flat-y, wall-x (standing like a front panel: length along x, width up), wall-y, upright-x (length up, width along x), upright-y.'
const PLAN = '{"name": string, "parts": [{"name": string, "width": number, "length": number, "thickness": number, "x": number, "y": number, "z": number, "lies": string}], "steps": [string]}'

/** Chat turns as the service takes them: starting with the user, and never two from the same side in a row. */
export function alternate(turns: { role: 'user' | 'assistant'; text: string }[]): { role: 'user' | 'assistant'; content: { type: 'text'; text: string }[] }[] {
  const out: { role: 'user' | 'assistant'; content: { type: 'text'; text: string }[] }[] = []
  for (const t of turns) {
    if (!out.length && t.role === 'assistant') continue
    const last = out[out.length - 1]
    if (last && last.role === t.role) last.content[0].text += `\n\n${t.text}`
    else out.push({ role: t.role, content: [{ type: 'text', text: t.text }] })
  }
  return out
}

export function buildRequest(t: Task, model: string): { model: string; max_tokens: number; system: string; messages: unknown[] } {
  const image = (data: string) => {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(data)
    if (!m) throw new Error("That picture couldn't be sent.")
    return { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }
  }
  const json = 'Answer with JSON only, no other text.'
  if (t.task === 'photoPlan' && t.sketch) return {
    model, max_tokens: 8000,
    system: `You read a hand-drawn sketch of a woodworking project, with measurements written on it, and turn it into a design made of rectangular wooden parts, for a home woodworker to check and correct. Use the written measurements exactly (feet and inches, fractions); where a size isn't written, estimate it from the drawing's proportions and the written sizes. ${SPACE} Use common lumber thicknesses (3/4" boards and plywood, 1-1/2" for 2x lumber, 1-3/4" legs) unless the sketch says otherwise. Give short, plain build steps in order. ${json} Shape: ${PLAN}`,
    messages: [{ role: 'user', content: [image(t.image), { type: 'text', text: t.known ? `Also known: ${t.known.slice(0, 100)}. Turn the sketch into parts.` : 'Turn the sketch into parts, using the sizes written on it.' }] }]
  }
  if (t.task === 'photoPlan') return {
    model, max_tokens: 8000,
    system: `You turn a photo of a piece of furniture into a woodworking design made of rectangular wooden parts, for a home woodworker to check and correct. ${SPACE} Use common lumber thicknesses (3/4" boards and plywood, 1-1/2" for 2x lumber, 1-3/4" legs). Give short, plain build steps in order. ${json} Shape: ${PLAN}`,
    messages: [{ role: 'user', content: [image(t.image), { type: 'text', text: `Known measurement: ${t.known.slice(0, 100)}. Break the piece into its parts.` }] }]
  }
  if (t.task === 'woodId') return {
    model, max_tokens: 800,
    system: `You identify wood species from a photo of a board for a home woodworker. Give up to three guesses, most likely first, as species names (common North American names). For each say how sure ("likely", "maybe" or "unsure") and what to look at to tell (grain, pores, colour, smell, weight). ${json} Shape: {"guesses": [{"species": string, "sure": string, "look": string}]}`,
    messages: [{ role: 'user', content: [image(t.image), { type: 'text', text: 'What wood is this?' }] }]
  }
  if (t.task === 'treeId') return {
    model, max_tokens: 1000,
    system: `You identify trees and woods from photos for a home woodworker${t.mode === 'tree' ? ' who found a standing tree (photos of its leaves, bark, fruit or the whole tree)' : ' who has a board or log (photos of its face or freshly cut end grain)'}. Leaves, fruit and end grain are the surest signs; bark alone is weak, so say so when it is all you have. Choose only from these woods: ${t.woods.slice(0, 6000)}. Give up to three guesses, most likely first. For each say how sure ("likely", "maybe" or "unsure") and, in one or two plain sentences, what in the photos points to it and what to check to be sure. If the photos don't show a tree or wood, give no guesses. ${json} Shape: {"guesses": [{"species": string, "sure": string, "look": string}]}`,
    messages: [{ role: 'user', content: [
      ...t.photos.slice(0, 3).flatMap(p => [{ type: 'text', text: `Photo of the ${p.part.slice(0, 40)}:` }, image(p.image)]),
      { type: 'text', text: t.answers ? `What I can see:\n${t.answers.slice(0, 2000)}\nWhat is it?` : 'What is it?' }
    ] }]
  }
  if (t.task === 'chat') return {
    model, max_tokens: 8000,
    system: `You are the design helper in a woodworking app. The user chats to build and change the design shown in the 3D view. Answer with a short, friendly reply in plain words (no jargon, inches only) and the changes to make. ${SPACE}
Change kinds (part is a part id from the design, a part name such as "the shelves" for every shelf, or "*" for everything):
{"kind":"template","id":string,"params":{key:value}} starts over from a template (use when the user asks for a new piece one fits);
{"kind":"params","patch":{key:value}} changes the live template's settings (prefer this while the design is a live template);
{"kind":"overall","axis":"x"|"y"|"z","size":number} makes the whole design that size (x wide, y deep, z tall);
{"kind":"resize","part":string,"width"?:number,"length"?:number,"thickness"?:number};
{"kind":"move","part":string,"dx":number,"dy":number,"dz":number};
{"kind":"remove","part":string}; {"kind":"rename","part":string,"name":string};
{"kind":"species","part":string,"species":species id};
{"kind":"add","part":{"name":string,"width":number,"length":number,"thickness":number,"x":number,"y":number,"z":number,"lies":string}}.
Templates:
${t.templates.slice(0, 6000)}
Species ids: ${t.species.slice(0, 6000)}
If the user only asks a question, answer it with no changes. If something can't be done, say so in the reply. ${json} Shape: {"reply": string, "actions": [change]}`,
    messages: alternate([
      ...t.history.slice(-10).map(h => ({ role: h.from === 'user' ? 'user' as const : 'assistant' as const, text: h.text.slice(0, 2000) })),
      { role: 'user', text: `The design now:\n${t.design.slice(0, 30000)}\n\nMy message: ${t.text.slice(0, 2000)}` }
    ])
  }
  return {
    model, max_tokens: 8000,
    system: `You turn a description of a woodworking project into a starting design. If one of these templates fits, answer {"template": id, "params": {key: value}} using only its keys:\n${t.templates.slice(0, 6000)}\nOtherwise answer a list of parts. ${SPACE} ${json} Parts shape: ${PLAN}`,
    messages: [{ role: 'user', content: [{ type: 'text', text: t.text.slice(0, 2000) }] }]
  }
}

export const UNREADABLE = "The helper's answer couldn't be read. Try again."

/** The first whole JSON value in some text (strings may hold brackets; anything after it is ignored). */
function firstJson(text: string): string | null {
  const start = text.search(/[[{]/)
  if (start < 0) return null
  let depth = 0, inStr = false, esc = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue }
    if (c === '"') inStr = true
    else if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') { if (--depth === 0) return text.slice(start, i + 1) }
  }
  return null
}

/** The JSON in the model's answer (it may come wrapped in a code fence, or with words around it). */
export function answerJson(body: any): unknown {
  if (body?.stop_reason === 'max_tokens') throw new Error('The helper ran out of room before it finished (the piece may be too complicated). Try a simpler piece or a closer photo.')
  const text: string = Array.isArray(body?.content) ? body.content.filter((c: any) => c?.type === 'text' && typeof c.text === 'string').map((c: any) => c.text).join('') : ''
  const m = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  const raw = firstJson(m ? m[1] : text)
  if (!raw) throw new Error(UNREADABLE)
  try { return JSON.parse(raw) } catch { throw new Error(UNREADABLE) }
}

/** A plain message for an answer that isn't OK, or null when it is. */
export function statusError(status: number): string | null {
  if (status === 401 || status === 403) return 'The API key was refused. Check it in Smart Helpers settings.'
  if (status === 404) return "The model name in Smart Helpers settings wasn't found. Put it back to the default (" + DEFAULT_MODEL + ').'
  if (status === 413) return 'That picture is too big to send. Try a smaller photo.'
  if (status === 429 || status === 529) return 'The helper is busy or the account has hit its limit. Try again in a minute.'
  if (status === 400) return "The helper couldn't use that request (the picture may be too big, or the model name is wrong in settings)."
  if (status < 200 || status >= 300) return `The online helper had a problem (${status}). Try again later.`
  return null
}
