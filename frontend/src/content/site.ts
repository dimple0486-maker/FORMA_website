/**
 * Editorial site copy that is not managed through the admin (studio story,
 * philosophy, values, team, process). Projects, services and testimonials
 * come from the API / database.
 */

const px = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`

export const nav = [
  { to: '/about', label: 'Studio' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/services', label: 'Services' },
  { to: '/process', label: 'Process' },
  { to: '/contact', label: 'Contact' },
] as const

export const studio = {
  name: 'FORMA',
  fullName: 'FORMA — Interior Studio',
  tagline: 'Spaces that feel like you.',
  address: ['42, 2nd Cross, Indiranagar', 'Bengaluru 560038, India'],
  hours: 'Mon – Sat · 10:00 – 19:00',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'Pinterest', href: 'https://www.pinterest.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  ],
}

export const images = {
  hero: px(29383010),
  intro: px(30183861),
  philosophyArch: px(6615806),
  studioDuo: px(6583357),
  studioWork: px(6583354),
  studioPortrait: px(6583359),
  materials: px(6580549),
  swatches: px(6583353),
  contact: px(6615807),
  processHero: px(5292240),
}

export const stats = [
  { value: '14', label: 'Years of practice' },
  { value: '160+', label: 'Spaces completed' },
  { value: '9', label: 'Cities across India' },
]

export const principles = [
  { n: 'i.', title: 'Light first', body: 'We plan every room around how daylight enters, moves and leaves it.' },
  { n: 'ii.', title: 'Honest material', body: 'Stone, lime, oak and linen — chosen to age gracefully, never to impress briefly.' },
  { n: 'iii.', title: 'Made to be lived in', body: 'Beauty that holds up to children, guests, monsoons and ordinary Tuesdays.' },
]

export const story = [
  'FORMA began in 2012 as a two-person practice in a converted garage in Indiranagar, drawing kitchens by hand for friends and neighbours. The question we asked then still guides every project: how should this space make you feel at the end of an ordinary day?',
  'Today we are a studio of architects, interior designers, visualisers and site managers working across India. We remain deliberately small, taking on a limited number of commissions each year so that the founders stay involved from first sketch to final cushion.',
]

export const approach = [
  { title: 'We listen before we draw', body: 'Every commission begins with time spent understanding your routines, rituals, collections and the way light moves through your space.' },
  { title: 'We design the whole, not the parts', body: 'Architecture, joinery, lighting, furniture and art are developed together, so nothing feels added on.' },
  { title: 'We detail for decades', body: 'We draw every junction and specify materials that patina beautifully, so your interior improves with age.' },
]

export const values = [
  { title: 'Restraint', body: 'Fewer, better things. We edit until only what matters remains.' },
  { title: 'Craft', body: 'We work with Indian artisans — stone carvers, joiners, weavers — and credit them by name.' },
  { title: 'Transparency', body: 'Clear fees, itemised budgets and weekly site reports. No surprises.' },
  { title: 'Longevity', body: 'Timeless over trend. We design interiors that will still feel right in twenty years.' },
]

export const reasons = [
  { title: 'One accountable studio', body: 'Design, procurement and site execution under one roof and one contract.' },
  { title: 'Photoreal before build', body: 'Every room is visualised and approved in 3D before work begins on site.' },
  { title: 'Budgets you can trust', body: 'Itemised estimates at concept stage, tracked line by line through delivery.' },
  { title: 'Founders on every project', body: 'A founding partner reviews every drawing and attends every key site visit.' },
]

/** Team — illustrative portraits (Pexels). Replace with studio photography. */
export const team = [
  { name: 'Aditi Rao', role: 'Founding Partner · Interior Architect', image: px(6583352) },
  { name: 'Vikram Sethi', role: 'Founding Partner · Architect', image: px(6580547) },
  { name: 'Leela Menon', role: 'Design Director', image: px(5292238) },
  { name: 'Arjun Pillai', role: 'Head of Delivery', image: px(30767567) },
]

export const processSteps = [
  {
    n: '01',
    title: 'Discovery & Consultation',
    duration: '1 – 2 weeks',
    body: 'We meet at your space or our studio to understand how you live, what you love and what isn’t working. We review the site, budget and timeline, and agree a clear scope and fee proposal.',
    outputs: ['Site visit & measured survey', 'Lifestyle & brief questionnaire', 'Scope, fee & timeline proposal'],
    image: px(6583356),
  },
  {
    n: '02',
    title: 'Concept Development',
    duration: '2 – 3 weeks',
    body: 'We translate your brief into a design narrative: mood, palette, material direction and spatial ideas, presented as boards and sketches you can react to.',
    outputs: ['Design narrative & moodboards', 'Material and colour direction', 'Initial budget estimate'],
    image: px(6580549),
  },
  {
    n: '03',
    title: 'Space Planning',
    duration: '1 – 2 weeks',
    body: 'We test layout options against your routines — circulation, storage, privacy and light — and refine one plan that makes every square foot work.',
    outputs: ['Two to three layout options', 'Furniture placement plan', 'Approved general arrangement'],
    image: px(5292240),
  },
  {
    n: '04',
    title: '3D Visualization',
    duration: '2 – 3 weeks',
    body: 'Each room is modelled and rendered photorealistically so you can see proportions, finishes and lighting before anything is built — and change your mind cheaply.',
    outputs: ['Photoreal renderings per room', 'Lighting & material studies', 'Design sign-off'],
    image: px(12277296),
  },
  {
    n: '05',
    title: 'Material Selection',
    duration: '1 – 2 weeks',
    body: 'We assemble physical sample boards of stone, timber, fabric and finishes, source furniture and lighting, and issue a fully itemised specification and budget.',
    outputs: ['Physical material boards', 'Furniture & lighting schedule', 'Itemised final budget'],
    image: px(6583355),
  },
  {
    n: '06',
    title: 'Execution & Installation',
    duration: '8 – 20 weeks',
    body: 'Our site team manages vetted contractors and craftspeople against detailed drawings, with weekly progress reports, quality checks and budget tracking.',
    outputs: ['Construction drawings', 'Weekly site reports', 'Quality & snag inspections'],
    image: px(7031583),
  },
  {
    n: '07',
    title: 'Final Handover',
    duration: '1 week',
    body: 'We style every room — art, objects, bedding, flowers — then walk you through your new space with care guides and warranties. We return after three months to check in.',
    outputs: ['Styled handover', 'Care & maintenance guide', 'Three-month aftercare visit'],
    image: px(31817163),
  },
]
