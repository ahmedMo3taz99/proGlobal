// /dashboard/* — the signed-in customer area. Lazy-loaded as its own chunk
// (with its strings), rendered standalone without the site header/footer.
import './i18n';
import './dashboard.css';
import { lazy } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import OverviewPage from './OverviewPage';

// Sections other than the overview load on first visit.
const BotsPage = lazy(() => import('./BotsPage'));
const OrdersPage = lazy(() => import('./OrdersPage'));
const OrderDetailPage = lazy(() => import('./OrderDetailPage'));
const ProfilePage = lazy(() => import('./ProfilePage'));
const NotificationsPage = lazy(() => import('./NotificationsPage'));
const FilesPage = lazy(() => import('./FilesPage'));
const SupportPage = lazy(() => import('./SupportPage'));
const InvoicePage = lazy(() => import('../store/InvoicePage'));

function Invoice() {
  const { id } = useParams<{ id: string }>();
  return <InvoicePage key={id} embedded />;
}

export default function DashboardApp() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="bots" element={<BotsPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="orders/:id/invoice" element={<Invoice />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="files" element={<FilesPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
