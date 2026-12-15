// The Mohawk Finishing Products section: who they are, their product families in our own words, and links to
// their own pages (opened in the system browser). A&A Woodworking Studio is not affiliated with Mohawk.

export const MOHAWK_SITE = 'https://www.mohawk-finishing.com/'
export const MOHAWK_NOTE = 'A&A Woodworking Studio is not affiliated with or endorsed by Mohawk Finishing Products. Product names are theirs; descriptions here are ours. Always read the maker\'s data sheet and label.'

export const MOHAWK_ABOUT = [
  'Mohawk Finishing Products is a long-standing American maker of wood finishing and furniture touch-up and repair products, used by furniture makers, cabinet shops, refinishers and repair technicians.',
  'They are best known for touch-up and repair: fill sticks, burn-in sticks, colour sticks and powders, markers and aerosol toners — and for sprayed coatings, stains and sealers for shops.'
]

export type MohawkFamily = { name: string; what: string; use: string; url: string; generic: string }

export const MOHAWK_FAMILIES: MohawkFamily[] = [
  { name: 'Stains (including Ultra® Penetrating stains and Wiping Wood™ stains)', what: 'Dye and pigment stains for spraying or wiping, in a wide range of wood colours.', use: 'Colour step of a schedule; matching new parts to old.', url: 'https://www.mohawk-finishing.com/products/stains/', generic: 'Any dye or oil-based pigment stain' },
  { name: 'Aerosols, toners and Tone Finish®', what: 'Spray cans of clear finish, tinted toners and shading lacquers.', use: 'Adjusting colour evenly, blending a repair, and sealing or topcoating small jobs without a spray gun.', url: 'https://www.mohawk-finishing.com/products/aerosols/', generic: 'Aerosol lacquer and tinted toner' },
  { name: 'Coatings', what: 'Lacquers and other topcoats for spraying, from nitrocellulose to catalysed.', use: 'The topcoat step for shops that spray.', url: 'https://www.mohawk-finishing.com/products/coatings/', generic: 'Nitro, pre-cat or post-cat lacquer' },
  { name: 'Sealers and primers', what: 'First coats made to sand easily and to suit the topcoat above.', use: 'The seal step under lacquers and paint.', url: 'https://www.mohawk-finishing.com/products/sealers-primers/', generic: 'Sanding sealer, dewaxed shellac, primer' },
  { name: 'Fillers (Fil-Stik® putty sticks)', what: 'Soft coloured wax sticks for nail holes and small scratches in finished wood.', use: 'Quick touch-ups that don\'t need a finish over them.', url: 'https://www.mohawk-finishing.com/products/fillers/', generic: 'Coloured wax filler sticks' },
  { name: 'Burn-in sticks (including Hard-Fill)', what: 'Hard resin sticks melted into chips and gouges with a heated knife, then levelled.', use: 'Durable repairs in finished surfaces that can be finished over.', url: 'https://www.mohawk-finishing.com/products/burn-ins/', generic: 'Hard burn-in resin sticks' },
  { name: 'Colour replacement (Blendal® sticks and powders)', what: 'Colour in stick and powder form, blended with a binder and brushed on in thin layers.', use: 'Rebuilding missing colour and grain over a fill.', url: 'https://www.mohawk-finishing.com/products/color-replacement/', generic: 'Touch-up powders or artist\'s pigments in shellac' },
  { name: 'Markers and pencils', what: 'Touch-up and graining markers and pencils in wood colours.', use: 'Hiding scratches and drawing grain lines back across a repair.', url: 'https://www.mohawk-finishing.com/products/markers/', generic: 'Furniture touch-up markers' },
  { name: 'Liquid touch-up', what: 'Brush-on touch-up colours and finishes.', use: 'Small colour and sheen repairs.', url: 'https://www.mohawk-finishing.com/products/liquid-touch-up/', generic: 'Brush-on touch-up' },
  { name: 'Rubbing agents, polishes and waxes', what: 'Compounds and polishes for setting the final sheen, and products for care.', use: 'Rubbing out and everyday care.', url: 'https://www.mohawk-finishing.com/products/rubbing-agents/', generic: 'Rubbing compound, paste wax' }
]

export const MOHAWK_LINKS: { label: string; url: string }[] = [
  { label: 'Products', url: 'https://www.mohawk-finishing.com/products/' },
  { label: 'Document library (technical data sheets)', url: 'https://www.mohawk-finishing.com/resources/document-library/' },
  { label: 'Colour charts', url: 'https://www.mohawk-finishing.com/resources/color-charts/' },
  { label: 'Training workshops', url: 'https://www.mohawk-finishing.com/workshops/' }
]

/** The repair helper: pick the damage, get the usual fix, the steps, and what to buy (with a generic choice). */
export type Repair = { id: string; damage: string; products: string[]; generic: string; tools: string[]; steps: string[]; watch?: string }

export const MOHAWK_REPAIRS: Repair[] = [
  { id: 'scratch', damage: 'Light scratch in the finish', products: ['Touch-up marker', 'Graining pencil'], generic: 'Furniture touch-up markers in wood colours',
    tools: ['Soft cloth'], steps: ['Clean the area and let it dry.', 'Pick a marker a shade lighter than the wood; you can darken, not lighten.', 'Draw along the scratch, wipe off the extra at once.', 'Use a graining pencil to carry the grain lines across.', 'Blend the sheen with a little aerosol topcoat if it looks dull.'] },
  { id: 'nail-hole', damage: 'Nail hole or small dent in finished wood', products: ['Fil-Stik® putty stick'], generic: 'Coloured wax filler sticks',
    tools: ['Plastic scraper or old credit card', 'Soft cloth'], steps: ['Pick the colour that matches the lightest part of the grain.', 'Rub the stick across the hole until it is full.', 'Scrape flush with a plastic edge and buff with a cloth.', 'No topcoat needed; wax won\'t take one.'],
    watch: 'Wax filler goes on finished wood only. Don\'t put any finish over it.' },
  { id: 'gouge', damage: 'Gouge, chip or broken corner', products: ['Burn-in stick (Hard-Fill)', 'Heated burn-in knife', 'Blendal® powders', 'Finish-Up aerosol'], generic: 'Hard melt fill sticks, a burn-in knife, touch-up powders and a matching aerosol topcoat',
    tools: ['Burn-in knife', 'Leveling tool or scraper', 'Fine artist\'s brush', 'Glass or palette', '0000 steel wool'], steps: [
      'Clean the damage and remove loose wood or finish.', 'Melt the burn-in stick into the gouge with the heated knife, slightly overfilled.', 'Level it flush with a scraper or leveller once it hardens.',
      'Mix Blendal powder into a few drops of Finish-Up on glass.', 'Stipple the colour on with the brush tip in thin layers, keeping the brush barely wet.', 'Draw the grain lines back across the repair.',
      'Dry a few minutes (or 10 to 20 seconds with a heat gun) and dust with 0000 steel wool.', 'Wipe on thin topcoats of Finish-Up in gloss, satin or flat to match the sheen.'
    ], watch: 'Regular nitrocellulose aerosol lacquer can lift or wrinkle Finish-Up; stay with the same family of products.' },
  { id: 'missing-colour', damage: 'Missing colour over a filled spot', products: ['Blendal® powders', 'Finish-Up aerosol'], generic: 'Touch-up powders with a clear binder',
    tools: ['Fine artist\'s brush', 'Glass or palette'], steps: ['Start lighter than the wood and build up.', 'Stipple thin layers, matching the background colour first.', 'Add grain lines with a darker mix or a graining pencil.', 'Seal with a thin topcoat to match the sheen.'] },
  { id: 'uneven-colour', damage: 'Uneven colour across a piece', products: ['Aerosol toner', 'Shading lacquer'], generic: 'Tinted aerosol toners',
    tools: ['Tack cloth'], steps: ['Clean and lightly scuff the area.', 'Hold the can 10 to 12" away and mist light passes, moving all the time.', 'Let each pass flash off; stop as soon as the colour is even.', 'Topcoat to match the sheen.'],
    watch: 'Toners build colour fast; several light passes are easier to control than one heavy one.' },
  { id: 'sheen', damage: 'Dull or uneven sheen', products: ['Rubbing compounds', 'Polishes', 'Aerosol topcoat'], generic: 'Rubbing compound, polish, or a clear aerosol in the right sheen',
    tools: ['Soft pads', 'Clean cloths'], steps: ['Clean off wax and polish.', 'Rub out with compound to raise the sheen, or 0000 steel wool to lower it.', 'Or spray a light topcoat; mix gloss and flat to match the rest.'] },
  { id: 'water-ring', damage: 'White water ring or haze', products: ['Blush remover aerosol (a lacquer product)'], generic: 'Blush remover, or a mild heat and a dry cloth',
    tools: ['Hair dryer on low', 'Soft cloth'], steps: ['White means moisture trapped in the finish, not in the wood.', 'Try gentle heat from a hair dryer, moving it, until the white fades.', 'For lacquer finishes, mist blush remover lightly.', 'Polish to blend the sheen.'],
    watch: 'A black ring means water reached the wood; that needs the finish stripped and the wood bleached (oxalic acid).' },
  { id: 'burn', damage: 'Burn mark (cigarette, hot pan)', products: ['Burn-in stick', 'Blendal® powders', 'Finish-Up aerosol'], generic: 'Fill sticks, touch-up powders and an aerosol topcoat',
    tools: ['Sharp knife or scraper', 'Burn-in knife'], steps: ['Scrape out the charred wood until clean, keeping the edges gentle.', 'Fill as for a gouge with a burn-in stick.', 'Colour, grain and topcoat to match.'] }
]

/** Things that go wrong when finishes are mixed. */
export const MOHAWK_COMPAT: string[] = [
  'Regular nitrocellulose aerosol lacquer can lift or wrinkle Finish-Up. Topcoat with the same product family.',
  'Don\'t spray retarder or flow additives over Finish-Up.',
  'Wax fillers (Fil-Stik) are for finished wood; nothing sticks over them.',
  'Lacquer over oil-based stain needs the stain fully dry (often a day or more) or it can lift.',
  'Test every repair product on a hidden spot first and read its data sheet.'
]
