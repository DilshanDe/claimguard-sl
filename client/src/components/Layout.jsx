import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  BookOpen,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  ShieldCheck,
  User,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/constants";
import { fmtDateTime } from "../utils/format";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/case-studies", label: "Case studies", icon: BookOpen },
  { to: "/clauses", label: "SBD 02 clauses", icon: Scale },
  { to: "/notifications", label: "Notifications", icon: Bell },
];

const LEVEL_DOT = { danger: "bg-red-500", warning: "bg-amber-500", info: "bg-sky-500" };

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unreadCount: 0, data: [] });
  const ref = useRef(null);

  const load = () =>
    api
      .get("/notifications?limit=8")
      .then((r) => setData(r.data))
      .catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const markAll = async () => {
    await api.patch("/notifications/read-all");
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="btn-ghost relative p-2"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load();
        }}
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {data.unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-[18px] text-white">
            {data.unreadCount > 9 ? "9+" : data.unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 z-30 mt-2 w-80 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            {data.unreadCount > 0 && (
              <button type="button" className="text-xs font-medium text-brand-700 hover:underline" onClick={markAll}>
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {data.data.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-500">You're all caught up.</p>}
            {data.data.map((n) => (
              <Link
                key={n._id}
                to={n.claim ? `/claims/${n.claim._id || n.claim}` : "/notifications"}
                onClick={() => {
                  setOpen(false);
                  if (!n.read) api.patch(`/notifications/${n._id}/read`).then(load);
                }}
                className={`flex gap-2.5 border-b border-slate-100 px-4 py-2.5 hover:bg-slate-50 ${n.read ? "" : "bg-brand-50/40"}`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${LEVEL_DOT[n.level] || "bg-slate-400"}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{n.title}</span>
                  <span className="block text-xs text-slate-500">{fmtDateTime(n.createdAt)}</span>
                </span>
              </Link>
            ))}
          </div>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block px-4 py-2 text-center text-xs font-medium text-brand-700 hover:bg-slate-50"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebar = (
    <nav className="flex h-full flex-col">
      <Link to="/" className="flex items-center gap-2 px-5 py-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-sm font-semibold text-slate-900">ClaimGuard SL</span>
          <span className="block text-[11px] text-slate-500">SBD 02 · RIBA 2020</span>
        </span>
      </Link>
      <div className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                isActive ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </div>
      <div className="border-t border-slate-200 p-3">
        <NavLink
          to="/profile"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
            {(user?.name || "?").slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-slate-800">{user?.name}</span>
            <span className="block text-xs text-slate-500">{ROLE_LABELS[user?.role]}</span>
          </span>
        </NavLink>
        <button
          type="button"
          className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
        {sidebar}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setMobileOpen(false)}>
          <aside className="h-full w-64 bg-white" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur lg:px-8">
          <button type="button" className="btn-ghost p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>
          <span className="hidden text-sm text-slate-500 lg:block">Proactive claim management for the Engineer</span>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Link to="/profile" className="btn-ghost p-2" aria-label="Profile">
              <User className="h-5 w-5" />
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
