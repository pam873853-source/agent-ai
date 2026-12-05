import { Landing } from "@/components/landing/Landing";
import { getAllSettings, DEFAULT_SETTINGS } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let title = DEFAULT_SETTINGS.landing_hero_title as string;
  let subtitle = DEFAULT_SETTINGS.landing_hero_subtitle as string;
  try {
    const s = await getAllSettings();
    title = (s.landing_hero_title as string) || title;
    subtitle = (s.landing_hero_subtitle as string) || subtitle;
  } catch {}
  return <Landing heroTitle={title} heroSubtitle={subtitle} />;
}
