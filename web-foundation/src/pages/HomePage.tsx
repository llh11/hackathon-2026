import { HeroSection } from '@/components/sections/HeroSection';
import { LiveDemoSection } from '@/components/sections/LiveDemoSection';
import { OverviewSection } from '@/components/sections/OverviewSection';
import { CaseCardSection } from '@/components/sections/CaseCardSection';
import { ShowcaseSection } from '@/components/sections/ShowcaseSection';
import { ClosingContactSection } from '@/components/sections/ClosingContactSection';

export function HomePage() {
  return (
    <>
      <HeroSection />
      <LiveDemoSection />
      <OverviewSection />
      <CaseCardSection />
      <ShowcaseSection />
      <ClosingContactSection />
    </>
  );
}
