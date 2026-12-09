import { z } from 'zod';
import { ITEM_SECTIONS, type SectionSlug } from '@/modules/item-admin';

export const sectionSchema = z.enum(Object.keys(ITEM_SECTIONS) as [SectionSlug, ...SectionSlug[]]);

/** % of what Anamaya keeps, or a fixed amount; null = none / use the section's. */
export const commissionSchema = z.object({
  percent: z.number().min(0).max(100).nullable(),
  fixed: z.number().min(0).max(10000).nullable(),
}).nullable();
