import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FoundationProvider } from '@/context/FoundationContext';
import { HomePage } from '@/pages/HomePage';
import { LiveDemoPage } from '@/pages/LiveDemoPage';
import { ArchitecturePage } from '@/pages/ArchitecturePage';
import { CaseCardPage } from '@/pages/CaseCardPage';
import { ShowcaseIndexPage } from '@/pages/ShowcaseIndexPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { RouteLabPage } from '@/pages/RouteLabPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { CurveDigitizerPage } from '@/pages/CurveDigitizerPage';
import { ThresholdLabPage } from '@/pages/ThresholdLabPage';
import { TokenDancePage } from '@/pages/TokenDancePage';

export function App() {
  return (
    <FoundationProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/demo" element={<LiveDemoPage />} />
            <Route path="/research-b" element={<LiveDemoPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />
            <Route path="/card" element={<CaseCardPage />} />
            <Route path="/showcase" element={<ShowcaseIndexPage />} />
            <Route path="/showcase/:slug" element={<ProjectDetailPage />} />
            <Route path="/lab" element={<RouteLabPage />} />
            <Route path="/workspace" element={<WorkspacePage />} />
            <Route path="/ai" element={<TokenDancePage />} />
            <Route path="/tools/curve-digitizer" element={<CurveDigitizerPage />} />
            <Route path="/tools/threshold-lab" element={<ThresholdLabPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FoundationProvider>
  );
}

export default App;
