import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AppView, PublicConfig } from './types';
import { auth, testConnection } from './lib/firebase';
import { fetchLogoDataUrl, fetchPublicConfig } from './lib/dataService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { ParticipantFlow } from './components/ParticipantFlow';
import { VerifyPage } from './components/VerifyPage';
import { InstructorDashboard } from './components/InstructorDashboard';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('participate');
  const [verifyCertParam, setVerifyCertParam] = useState<string>('');

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configLoading, setConfigLoading] = useState<boolean>(true);
  const [configLogoUrl, setConfigLogoUrl] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  // Startup connection check & URL query parameter routing (?verify=CERT-...)
  useEffect(() => {
    void testConnection();
    const params = new URLSearchParams(window.location.search);
    const verifyParam = params.get('verify');
    const viewParam = params.get('view');

    if (verifyParam) {
      setVerifyCertParam(verifyParam);
      setActiveView('verify');
    } else if (viewParam === 'dashboard') {
      setActiveView('dashboard');
    } else if (viewParam === 'verify') {
      setActiveView('verify');
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load public active program config
  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const cfg = await fetchPublicConfig();
      setConfig(cfg);
      if (cfg && cfg.logoId) {
        setConfigLogoUrl(await fetchLogoDataUrl(cfg.logoId));
      } else {
        setConfigLogoUrl(null);
      }
    } catch {
      setConfig(null);
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    const url = new URL(window.location.href);
    url.searchParams.delete('verify');
    url.searchParams.delete('view');
    url.searchParams.delete('admin');
    url.searchParams.delete('instructor');
    if (view === 'verify' && verifyCertParam) {
      url.searchParams.set('verify', verifyCertParam);
    } else if (view !== 'participate') {
      url.searchParams.set('view', view);
    }
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToVerify = (certNumber: string) => {
    setVerifyCertParam(certNumber);
    setActiveView('verify');
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('verify', certNumber);
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfigUpdated = useCallback((newConfig: PublicConfig, newLogoUrl: string | null) => {
    setConfig(newConfig);
    setConfigLogoUrl(newLogoUrl);
  }, []);

  return (
    <ErrorBoundary>
      <div dir="rtl" className="min-h-screen flex flex-col bg-[#F7F8F6] text-[#18221F]">
        <Header
          activeView={activeView}
          onNavigate={handleNavigate}
          isInstructorSignedIn={Boolean(user)}
        />

        <div className="flex-1">
          {activeView === 'participate' && (
            <ParticipantFlow
              config={config}
              configLoading={configLoading}
              configLogoUrl={configLogoUrl}
              onGoToVerify={handleGoToVerify}
              onGoToDashboard={() => handleNavigate('dashboard')}
            />
          )}

          {activeView === 'verify' && <VerifyPage initialCertNumber={verifyCertParam} />}

          {activeView === 'dashboard' && (
            <InstructorDashboard
              user={user}
              authReady={authReady}
              config={config}
              configLogoUrl={configLogoUrl}
              onConfigUpdated={handleConfigUpdated}
              onPreviewParticipantFlow={() => handleNavigate('participate')}
            />
          )}
        </div>

        {/* Quiet Minimal Footer */}
        <footer className="no-print border-t border-[#E0E5DF] bg-white py-5 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#62716B]">
            <span>منصة التحضير والتقييم والشهادات</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => handleNavigate('participate')}
                className="hover:text-[#0F4C45] transition-colors"
              >
                بوابة المشارك
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigate('verify')}
                className="hover:text-[#0F4C45] transition-colors"
              >
                التحقق من شهادة
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="hover:text-[#0F4C45] transition-colors"
              >
                لوحة المحاضر
              </button>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
