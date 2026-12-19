import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { Spinner } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import { Login, Register } from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import Wizard from "./pages/Wizard";
import MasterPlan from "./pages/MasterPlan";
import Claims from "./pages/Claims";
import ClaimDetail from "./pages/ClaimDetail";
import CaseStudies from "./pages/CaseStudies";
import Clauses from "./pages/Clauses";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="projects/:id/wizard" element={<Wizard />} />
        <Route path="projects/:id/master-plan" element={<MasterPlan />} />
        <Route path="projects/:id/claims" element={<Claims />} />
        <Route path="claims/:id" element={<ClaimDetail />} />
        <Route path="case-studies" element={<CaseStudies />} />
        <Route path="clauses" element={<Clauses />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<Profile />} />
        <Route
          path="*"
          element={
            <div className="card px-6 py-14 text-center">
              <p className="font-medium">Page not found</p>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}
