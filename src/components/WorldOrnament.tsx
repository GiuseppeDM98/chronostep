/**
 * The drawn ornaments of the worlds that have one.
 *
 * All of them are in the markup and all of them are `display: none`; the world's stylesheet turns
 * its own on. Rendering by `useTheme().world` instead would show nothing on the first paint and
 * pop the drawing in after hydration. They are decoration: aria-hidden, never focusable, never
 * under a word, and they do not move.
 *
 * A drawing is named by `data-ornament`. A world's rule shows its drawing by naming the place as
 * well as the drawing, so that rendering this component somewhere else shows nothing of the
 * worlds that did not ask for it there.
 */
const WorldOrnament = () => (
  <>
    {/* Fucina's gauge: rings, graduations and cross-hairs, and nothing that points at a value.
        It had two thick arcs, one of them gold, and they read as a measurement of the day. */}
    <svg
      data-ornament="gauge"
      className="cs-ornament"
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="100" cy="100" r="97" strokeWidth="1" />
      <circle cx="100" cy="100" r="88" strokeWidth="5" strokeDasharray="1.6 7.6" />
      <circle cx="100" cy="100" r="76" strokeWidth="1" />
      <circle cx="100" cy="100" r="58" strokeWidth="1" strokeDasharray="60 31" />
      <circle cx="100" cy="100" r="40" strokeWidth="8" strokeDasharray="2 10.57" />
      <circle cx="100" cy="100" r="24" strokeWidth="1" />
      <path d="M100 3v16M100 181v16M3 100h16M181 100h16M100 76v-10M100 124v10M76 100H66M124 100h10" strokeWidth="1.5" />
      <path d="M31 31l11 11M169 31l-11 11M31 169l11-11M169 169l-11-11" strokeWidth="1" />
    </svg>
    {/* Parsec's orbits: thin ellipses around a small body, one of them dashed in the accent, crossed
        by a dotted course. The parts the stylesheet colours are named by `data-part`. */}
    <svg
      data-ornament="orbit"
      className="cs-ornament"
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.6"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="200" cy="200" rx="196" ry="72" transform="rotate(-24 200 200)" />
      <ellipse data-part="lit" cx="200" cy="200" rx="150" ry="52" transform="rotate(-24 200 200)" strokeDasharray="3 5" />
      <ellipse cx="200" cy="200" rx="102" ry="34" transform="rotate(-24 200 200)" />
      <ellipse cx="200" cy="200" rx="58" ry="18" transform="rotate(-24 200 200)" strokeDasharray="1 4" />
      <circle cx="200" cy="200" r="13" />
      <circle cx="200" cy="200" r="20" strokeDasharray="2 4" />
      <path d="M40 330 360 70" strokeDasharray="1 7" />
      <circle data-part="body" cx="62" cy="262" r="4" />
      <circle cx="62" cy="262" r="9" />
      <circle data-part="body" cx="296" cy="150" r="2.5" />
      <circle cx="118" cy="204" r="2" fill="currentColor" stroke="none" />
      <path d="M330 96h14M337 89v14" strokeWidth="0.8" />
    </svg>
  </>
);

export default WorldOrnament;
