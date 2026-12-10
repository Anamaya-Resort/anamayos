import { Cormorant_Garamond, Lato } from 'next/font/google';

/** anamaya.com fonts for the website cards (CSS variables used by the [data-site-card] tokens). */
export const siteSerif = Cormorant_Garamond({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-site-serif', display: 'swap' });
export const siteSans = Lato({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-site-sans', display: 'swap' });
export const siteFontVars = `${siteSerif.variable} ${siteSans.variable}`;
