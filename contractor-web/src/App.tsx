import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { type ContractorRFI, INITIAL_CONTRACTOR_RFIS } from './data/mockData';
import { fetchRFIsFromBackend, getAuthToken } from './services/api';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CreateRFIPage from './pages/CreateRFIPage';
import MyRFIsPage from './pages/MyRFIsPage';
import RFIDetailsPage from './pages/RFIDetailsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  const [rfis, setRfis] = useState<ContractorRFI[]>(INITIAL_CONTRACTOR_RFIS);

  const loadRFIs = useCallback(() => {
    if (!getAuthToken()) return;
    fetchRFIsFromBackend()
      .then((list) => {
        if (list.length > 0) setRfis(list);
      })
      .catch(() => {
        // Keep local mock RFIs if backend is offline
      });
  }, []);

  useEffect(() => {
    loadRFIs();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadRFIs();
      }
    };
    window.addEventListener('focus', loadRFIs);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const pollTimer = window.setInterval(loadRFIs, 15000);

    return () => {
      window.removeEventListener('focus', loadRFIs);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(pollTimer);
    };
  }, [loadRFIs]);

  const handleCreateRFI = (newRfi: ContractorRFI) => {
    setRfis((prev) => [newRfi, ...prev]);
  };

  const handleUpdateRFI = (updatedRfi: ContractorRFI) => {
    setRfis((prev) => {
      const exists = prev.some((item) => item.id === updatedRfi.id);
      if (!exists) return [updatedRfi, ...prev];
      return prev.map((item) => (item.id === updatedRfi.id ? updatedRfi : item));
    });
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage onLoginSuccess={loadRFIs} />} />
        <Route path="/dashboard" element={<DashboardPage rfis={rfis} onRefreshRFIs={loadRFIs} />} />
        <Route path="/create-rfi" element={<CreateRFIPage onCreateRFI={handleCreateRFI} />} />
        <Route path="/my-rfis" element={<MyRFIsPage rfis={rfis} onRefreshRFIs={loadRFIs} />} />
        <Route
          path="/rfis/:id"
          element={<RFIDetailsPage rfis={rfis} onUpdateRFI={handleUpdateRFI} />}
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
