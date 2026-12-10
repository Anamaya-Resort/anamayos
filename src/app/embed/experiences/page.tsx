import { isExperienceSection } from '@/modules/experiences';
import { loadExperiences } from '@/modules/experiences/server';
import { ExperienceEmbed } from './experience-embed';

/**
 * PUBLIC page: website experience cards, for a frame on anamaya.com or any site.
 * ?codes=TO-03,AC-02 (in that order) or ?section=tours. The loader script
 * /embed/experiences.js makes the frames and keeps their height right.
 */
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { codes, section, frame } = await searchParams;
  const list = await loadExperiences({
    codes: codes?.split(',').slice(0, 60),
    section: section && isExperienceSection(section) ? section : undefined,
  });
  return <ExperienceEmbed experiences={list} frame={frame ?? null} />;
}
