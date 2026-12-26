import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import Layout from './components/layout/Layout';
import { AccessibilityProvider } from './context/AccessibilityContext';

// Lazy Load Pages for Optimization
const IntelligenceWorkspace = lazy(() => import('./pages/IntelligenceWorkspace'));
const Dashboard      = lazy(() => import('./pages/Dashboard'));
const SecurityUpdates = lazy(() => import('./pages/SecurityUpdates'));
const Sources        = lazy(() => import('./pages/Sources'));
const Archives       = lazy(() => import('./pages/Archives'));
const Enrichment     = lazy(() => import('./pages/Enrichment'));
const MitreHeatmap   = lazy(() => import('./pages/MitreHeatmap'));
const MitreNews      = lazy(() => import('./pages/MitreNews'));
const ReportsHub     = lazy(() => import('./pages/ReportsHub'));
const Settings       = lazy(() => import('./pages/Settings'));
const AiThreats      = lazy(() => import('./pages/AiThreats'));
const Cases          = lazy(() => import('./pages/Cases'));
const AIBrief        = lazy(() => import('./pages/AIBrief'));
const VulnerabilitiesView = lazy(() => import('./pages/VulnerabilitiesView'));

const LoadingSpinner = () => (
  <div
    role="status"
    aria-label="Loading page content"
    className="flex items-center justify-center h-full text-[#2563EB] min-h-[300px]"
  >
    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#2563EB]"></div>
    <span className="sr-only">Loading page content...</span>
  </div>
);

function App() {
  return (
      <AccessibilityProvider>
        <BrowserRouter>
          <Suspense fallback={<LoadingSpinner />}>
            <Routes>
              <Route path="/" element={<Layout />}>
              {/* Primary Analyst Workspace */}
              <Route index element={<Dashboard />} />
              <Route path="intelligence" element={<IntelligenceWorkspace />} />
              <Route path="news"         element={<IntelligenceWorkspace />} />
              <Route path="global-news"  element={<IntelligenceWorkspace />} />
              <Route path="overview"     element={<Dashboard />} />

              {/* Vulnerabilities */}
              <Route path="vulnerabilities" element={<VulnerabilitiesView />} />

              {/* Firewall updates, system patches, malicious IPs */}
              <Route path="updates" element={<SecurityUpdates />} />

              {/* AI security, evidence and reporting deadlines */}
              <Route path="ai-threats" element={<AiThreats />} />
              <Route path="cases" element={<Cases />} />

              {/* Investigation & Enrichment */}
              <Route path="investigate"  element={<Enrichment />} />
              <Route path="enrich"       element={<Enrichment />} />

              {/* Detections & Frameworks */}
              <Route path="detections"   element={<Navigate to="/investigate#rules" replace />} />
              <Route path="mitre"        element={<MitreHeatmap />} />
              <Route path="mitre-news"   element={<MitreNews />} />
              <Route path="mitre/news"   element={<MitreNews />} />
              <Route path="rules"        element={<Navigate to="/investigate#rules" replace />} />

              {/* Reports & Exports */}
              <Route path="reports"      element={<ReportsHub />} />

              {/* Source Health & Feeds */}
              <Route path="sources"      element={<Sources />} />

              {/* Intelligence Archives & Critical Radar */}
              <Route path="threats"      element={<Navigate to="/critical" replace />} />
              <Route path="archives"     element={<Archives />} />
              <Route path="critical"     element={<Navigate to="/intelligence?severity=Critical&time=7d" replace />} />
              <Route path="ai"           element={<AIBrief />} />
              <Route path="metrics"      element={<Navigate to="/" replace />} />

              {/* Administration & Settings */}
              <Route path="settings"     element={<Settings />} />

              {/* Catch-all fallback to Overview */}
              <Route path="*"            element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AccessibilityProvider>
);
}

export default App;
