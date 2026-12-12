import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { WelcomePage } from './pages/WelcomePage';
import { CreateGroupPage } from './pages/CreateGroupPage';
import { InviteAcceptPage } from './pages/InviteAcceptPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ParticipantDashboardPage } from './pages/ParticipantDashboardPage';
import { DashboardRedirectPage } from './pages/DashboardRedirectPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/create-group" element={<CreateGroupPage />} />
          <Route path="/invite/:token" element={<InviteAcceptPage />} />
          <Route path="/dashboard" element={<DashboardRedirectPage />} />
          <Route path="/groups/:groupId/admin" element={<AdminDashboardPage />} />
          <Route path="/groups/:groupId" element={<ParticipantDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
