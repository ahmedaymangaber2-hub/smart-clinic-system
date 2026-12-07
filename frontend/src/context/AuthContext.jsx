import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE, apiRequest } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('clinic_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('clinic_token'));
  const [notifications, setNotifications] = useState([]);
  const [liveToast, setLiveToast] = useState(null);

  useEffect(() => {
    if (!token || !user) return;

    apiRequest('/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});

    const socket = io(API_BASE, { auth: { token } });
    socket.on('new_notification', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setLiveToast(notif);
      setTimeout(() => setLiveToast(null), 5000);
    });

    return () => socket.disconnect();
  }, [token, user]);

  const login = (userData, authToken) => {
    localStorage.setItem('clinic_user', JSON.stringify(userData));
    localStorage.setItem('clinic_token', authToken);
    setUser(userData);
    setToken(authToken);
  };

  const logout = () => {
    localStorage.removeItem('clinic_user');
    localStorage.removeItem('clinic_token');
    setUser(null);
    setToken(null);
    setNotifications([]);
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, notifications, markAllRead, liveToast }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
