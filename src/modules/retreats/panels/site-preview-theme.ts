/**
 * The public Anamaya site's look, used ONLY by the retreat previews in Edit Retreat > Media
 * (Geoff, 2026-Dec-09). Copied from /calendar2 (~/anamaya-calendar2/src/index.js) and
 * /retreat3 (~/Desktop/Anamaya/retreats_deploy/_chrome_build/build_retreat3.py).
 * If the site's colours change, change them here: the previews read nothing else.
 */
export const SITE = {
  terra: '#ae564b',
  terraDeep: '#8f4238',
  olive: '#7d8a2e',
  oliveDeep: '#687511',
  sage: '#7aa59e',
  paper: '#fbfaf6',
  ink: '#2c2a26',
  muted: '#6f6960',
  body: '#55504a',
  line: '#e6ddc9',
  dots: '#e0d7c2',
  rateBg: '#f8f5ec',
  photoBg: '#efe9db',
  ghostHover: '#f6ece3',
} as const;
