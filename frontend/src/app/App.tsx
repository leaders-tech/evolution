/*
This file builds the main frontend layout, routes, and route guards.
Edit this file when top-level pages, navigation, or auth guard behavior changes.
Copy the route pattern here when you add another top-level page.
*/

import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "./auth";
import { SimulatorPage } from "../pages/SimulatorPage";
import { HowItWorksPage } from "../pages/HowItWorksPage";
import { LoginPage } from "../pages/LoginPage";
import { RunsPage } from "../pages/RunsPage";
import { AdminPage } from "../pages/AdminPage";
import { NotFoundPage } from "../pages/NotFoundPage";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-1.5 whitespace-nowrap hover:bg-white/10 ${isActive ? "bg-white/10 text-white" : "text-slate-300"}`;

function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [error, setError] = useState("");

  const onLogout = async () => {
    setError("");
    try {
      await logout();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not log out. Please try again.");
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <NavLink to="/" className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-7 w-7" />
            {/* On phones only the icon shows, so the menu fits in one line. */}
            <span className="sr-only text-lg font-semibold tracking-tight text-white sm:not-sr-only">Evolution Lab</span>
          </NavLink>
          <nav className="flex flex-wrap items-center justify-end gap-1 text-sm font-medium">
            <NavLink className={linkClass} to="/" end>
              Simulator
            </NavLink>
            <NavLink className={linkClass} to="/how">
              How it works
            </NavLink>
            {user ? (
              <>
                <NavLink className={linkClass} to="/runs">
                  Saved worlds
                </NavLink>
                {user.is_admin && (
                  <NavLink className={linkClass} to="/admin">
                    Admin
                  </NavLink>
                )}
                <span className="hidden px-2 text-slate-500 sm:inline">{user.username}</span>
                <button className="rounded-full bg-white/10 px-3 py-1.5 text-slate-100 hover:bg-white/20" onClick={() => void onLogout()}>
                  Logout
                </button>
              </>
            ) : (
              <NavLink className="rounded-full bg-sky-400 px-4 py-1.5 font-semibold text-slate-950 hover:bg-sky-300" to="/login">
                Login
              </NavLink>
            )}
          </nav>
        </div>
      </header>
      <main className="p-3">
        {error ? (
          <p role="alert" className="mb-3 rounded-2xl bg-rose-500/15 px-4 py-3 text-rose-200">
            {error}
          </p>
        ) : null}
        {children}
      </main>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <p className="text-slate-400">Loading session...</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <p className="text-slate-400">Loading session...</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!user.is_admin) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<SimulatorPage />} />
        <Route path="/how" element={<HowItWorksPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage mode="register" />} />
        <Route
          path="/runs"
          element={
            <RequireAuth>
              <RunsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}
