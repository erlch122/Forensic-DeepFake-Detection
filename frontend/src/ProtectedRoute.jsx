import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children, roles }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return <div className="loading">Loading...</div>;
  }

  // not signed in
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // role check
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />; // redirect non-authorized users home
  }

  return children;
}



