import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { ScrollManager } from '@/components/layout/ScrollManager';
import { SectionRail } from '@/components/layout/SectionRail';
import { GridOverlay } from '@/components/layout/GridOverlay';
import { ToastContainer } from '@/components/ui/ToastContainer';

export function AppShell() {
  const { pathname } = useLocation();
  const isLandingPage = pathname === '/';

  return (
    <>
      <Navbar />
      <ScrollManager />
      <main><Outlet /></main>
      {isLandingPage && <SectionRail />}
      {isLandingPage && <GridOverlay />}
      <ToastContainer />
    </>
  );
}
