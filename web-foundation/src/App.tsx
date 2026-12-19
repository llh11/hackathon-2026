import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FoundationProvider } from '@/context/FoundationContext';
import { HomePage } from '@/pages/HomePage';

export function App() {
  return (
    <FoundationProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<HomePage />} />
            <Route path="*" element={<Navigate to="/research-b" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FoundationProvider>
  );
}

export default App;
