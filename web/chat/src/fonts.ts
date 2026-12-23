// Self-hosted fonts (DNR-103, MR-38). Vite copies the woff2 files into the bundle, so they are
// served from our own origin; sovereign mode allows no font CDN. Noto Sans is the frozen
// `--font-sans` token (#243 is still open). Devanagari and Odia come next in the stack, so Hindi
// and Odia text render in Noto too. Each Noto Sans file carries a unicode-range, so the browser
// downloads only the subsets a page uses. Licence: OFL-1.1 (see LICENCES.md).
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/500.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans/700.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-700.css";
import "@fontsource/noto-sans-oriya/oriya-400.css";
import "@fontsource/noto-sans-oriya/oriya-600.css";
import "@fontsource/noto-sans-oriya/oriya-700.css";

