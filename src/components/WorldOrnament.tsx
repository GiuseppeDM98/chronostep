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
  </>
);

export default WorldOrnament;
