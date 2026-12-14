import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ allowedRoles = ['admin'] }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  const hasDelegatedAdmin = allowedRoles.includes('admin') && Array.isArray(user.permissions) && user.permissions.length > 0;

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role) && !hasDelegatedAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
