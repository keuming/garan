import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { Layout } from './components/Layout.jsx';
import { Login } from './pages/Login.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Organizations } from './pages/Organizations.jsx';
import { OrganizationDetail } from './pages/OrganizationDetail.jsx';
import { ImeiSearch } from './pages/ImeiSearch.jsx';
import { TheftReports } from './pages/TheftReports.jsx';
import { BlockRequests } from './pages/BlockRequests.jsx';
import { Alerts } from './pages/Alerts.jsx';
import { Catalog } from './pages/Catalog.jsx';
import { Admins } from './pages/Admins.jsx';
import { AuditLog } from './pages/AuditLog.jsx';
import { Profile } from './pages/Profile.jsx';
import { Sales } from './pages/Sales.jsx';
import { Payments } from './pages/Payments.jsx';
import { Consumers } from './pages/Consumers.jsx';
import { ConsumerDetail } from './pages/ConsumerDetail.jsx';
import { PublicCertificate } from './pages/PublicCertificate.jsx';
import { PublicCheck } from './pages/PublicCheck.jsx';
import { PublicStolen } from './pages/PublicStolen.jsx';
import { PublicShop } from './pages/PublicShop.jsx';
import { RegistreVoles } from './pages/RegistreVoles.jsx';
import { BusinessDevelopers } from './pages/BusinessDevelopers.jsx';
import { SiteRequests } from './pages/SiteRequests.jsx';
import { DossierRequisition } from './pages/DossierRequisition.jsx';

const READERS = ['superadmin', 'admin', 'support'];
const INVESTIGATORS = ['superadmin', 'admin', 'police'];

function Protected({ roles, children }) {
  const { admin, ready, can } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="empty">Chargement…</div>;
  if (!admin) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !can(...roles)) return <div className="empty">Accès réservé.</div>;
  return children;
}

export function App() {
  return (
    <Routes>
      {/* Pages publiques */}
      <Route path="/v/:code" element={<PublicCertificate />} />
      <Route path="/verifier" element={<PublicCheck />} />
      <Route path="/voles" element={<PublicStolen />} />
      <Route path="/boutique/:shopId" element={<PublicShop />} />
      <Route path="/login" element={<Login />} />

      {/* Dossier judiciaire imprimable (plein écran, authentifié) */}
      <Route path="/dossier/:id" element={<Protected roles={INVESTIGATORS}><DossierRequisition /></Protected>} />

      {/* Back-office */}
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="profil" element={<Profile />} />
        <Route path="paiements" element={<Protected roles={['superadmin', 'admin']}><Payments /></Protected>} />
        <Route path="business-developpeurs" element={<Protected roles={['superadmin', 'admin']}><BusinessDevelopers /></Protected>} />
        <Route path="organisations" element={<Protected roles={READERS}><Organizations /></Protected>} />
        <Route path="organisations/:id" element={<Protected roles={READERS}><OrganizationDetail /></Protected>} />
        <Route path="imei" element={<Protected roles={INVESTIGATORS}><ImeiSearch /></Protected>} />
        <Route path="imei/:imei" element={<Protected roles={INVESTIGATORS}><ImeiSearch /></Protected>} />
        <Route path="ventes" element={<Protected roles={INVESTIGATORS}><Sales /></Protected>} />
        <Route path="usagers" element={<Protected roles={INVESTIGATORS}><Consumers /></Protected>} />
        <Route path="usagers/:id" element={<Protected roles={INVESTIGATORS}><ConsumerDetail /></Protected>} />
        <Route path="demandes-site" element={<Protected roles={READERS}><SiteRequests /></Protected>} />
        <Route path="declarations" element={<TheftReports />} />
        <Route path="registre-voles" element={<Protected roles={INVESTIGATORS}><RegistreVoles /></Protected>} />
        <Route path="blocages" element={<Protected roles={INVESTIGATORS}><BlockRequests /></Protected>} />
        <Route path="alertes" element={<Protected roles={INVESTIGATORS}><Alerts /></Protected>} />
        <Route path="catalogue" element={<Catalog />} />
        <Route path="administrateurs" element={<Protected roles={['superadmin']}><Admins /></Protected>} />
        <Route path="journal" element={<Protected roles={['superadmin']}><AuditLog /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
