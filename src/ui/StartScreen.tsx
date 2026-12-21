// The first screen: split down the middle. Kids go left into the Kids' Workshop (bright and round, big words);
// grown-ups go right into Master Shop (walnut and brass). There are no accounts, so nobody types a password.
import { studio } from './store'

function Birdhouse() {
  return (
    <svg aria-hidden viewBox="0 0 180 250" className="hidden h-40 w-28 sm:h-56 sm:w-40 md:block">
      <path d="M18 150V78L90 22l72 56v72z" fill="#ff8a4c" stroke="#10304d" strokeWidth="5" strokeLinejoin="round" />
      <path d="M4 84 90 14l86 70" fill="none" stroke="#e2532f" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="90" cy="92" r="22" fill="#10304d" />
      <path d="M68 128h44" stroke="#10304d" strokeWidth="6" strokeLinecap="round" />
      <path d="M90 150v100" stroke="#8a5a32" strokeWidth="12" />
    </svg>
  )
}

function Sun() {
  return (
    <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute bottom-24 right-6 h-24 w-24 max-md:hidden sm:h-28 sm:w-28">
      <circle cx="100" cy="100" r="52" fill="#ffd23f" />
      <g stroke="#ffd23f" strokeWidth="10" strokeLinecap="round"><path d="M100 18V2M100 198v-16M18 100H2M198 100h-16M42 42 30 30M158 158l12 12M158 42l12-12M42 158l-12 12" /></g>
    </svg>
  )
}

export function StartScreen() {
  const s = studio.getState()
  return (
    <main className="relative flex h-full flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <h1 className="absolute left-1/2 top-5 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/90 py-2 pl-2 pr-5 text-[15px] font-semibold text-walnut-ink shadow-lg">
        <svg aria-hidden viewBox="0 0 40 40" className="h-8 w-8"><rect width="40" height="40" rx="10" fill="#6b3d24" /><path d="M9 29 20 10l11 19M13.5 22h13" stroke="#f8e2a0" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        A&amp;A Woodworking Studio
      </h1>

      <section aria-labelledby="start-kids" className="relative flex flex-1 flex-col gap-3 overflow-hidden bg-[#4cb8f5] px-6 pb-6 pt-20 md:min-h-[560px] md:gap-4 md:px-8 md:pb-10 md:pt-24 font-kids text-[#10304d] sm:px-14">
        <Sun />
        <svg aria-hidden viewBox="0 0 640 140" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full">
          <path d="M0 60q160-60 320-20t320-10v110H0z" fill="#45c486" /><path d="M0 100q200-40 400 0t240 0v40H0z" fill="#2fa86c" />
        </svg>
        <p className="relative text-xl font-bold">For young makers</p>
        <h2 id="start-kids" className="relative text-5xl font-extrabold leading-[.95] sm:text-7xl">Kids&apos; Workshop</h2>
        <p className="relative max-w-sm text-xl font-medium leading-snug">Build real things with a grown-up nearby. Big buttons, picture steps, no tricky words.</p>
        <div className="relative mt-2 flex flex-wrap items-end gap-6">
          <button type="button" onClick={() => s.goto('kids')}
            className="whitespace-nowrap rounded-full bg-[#10304d] px-8 py-4 text-xl font-extrabold sm:text-2xl text-white shadow-[0_6px_0_#06192b] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white">
            Enter the Kids&apos; Workshop
          </button>
          <Birdhouse />
        </div>
        <p className="relative mt-auto max-w-xs text-base font-semibold">A grown-up can set things up in the parent area (the gear button).</p>
      </section>

      <div aria-hidden className="hidden w-3 shrink-0 bg-gradient-to-r from-brass-dark via-brass-light to-brass-dark md:block" />

      <section aria-labelledby="start-shop" className="bg-planks relative flex flex-1 flex-col gap-3 px-6 pb-8 pt-6 md:min-h-[560px] md:gap-4 md:px-8 md:pb-10 md:pt-24 text-walnut-cream sm:px-14">
        <p className="text-lg font-semibold text-brass-light">For grown-ups</p>
        <h2 id="start-shop" className="font-shop text-5xl font-bold leading-[.95] sm:text-7xl">Master Shop</h2>
        <p className="max-w-md text-lg leading-relaxed">Design furniture, print cut lists and build plans, and learn joinery one lesson at a time.</p>
        <div className="mt-2 flex max-w-md flex-col gap-3 rounded-3xl text-walnut-ink md:bg-white md:p-6 md:shadow-2xl">
          <ul className="flex flex-col gap-2 text-[15px] max-md:hidden text-walnut-muted">
            <li><b className="text-walnut-ink">Learn:</b> joinery, finishing, scroll saw and shop safety lessons.</li>
            <li><b className="text-walnut-ink">Design:</b> draw it, pull it into boards, get the cut list.</li>
            <li><b className="text-walnut-ink">Build:</b> step-by-step plans you can take to the bench.</li>
          </ul>
          <button type="button" onClick={() => s.goto('home')}
            className="btn-brass mt-2 rounded-full px-6 py-3.5 text-lg font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verdigris">
            Enter Master Shop
          </button>
        </div>
      </section>
    </main>
  )
}
