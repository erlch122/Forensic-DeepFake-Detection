import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, initializing } = useAuth();
  const location = useLocation();
  if (initializing) return null;

  console.log("[ProtectedRoute]", { path: location.pathname, user }); // TEMP log

  return user ? children : <Navigate to="/login" replace />;
}

