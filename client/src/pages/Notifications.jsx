import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Bell, Trash2 } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { EmptyState, PageHeader, Spinner } from "../components/ui";
import { fmtDateTime } from "../utils/format";

const LEVEL = {
  danger: "border-l-red-500",
  warning: "border-l-amber-500",
  info: "border-l-sky-500",
};

export default function Notifications() {
  const { user } = useAuth();
  const { data, loading, reload } = useFetch("/notifications?limit=100");

  const markAll = async () => {
    await api.patch("/notifications/read-all");
    reload();
  };

  const remove = async (id) => {
    await api.delete(`/notifications/${id}`);
    reload();
  };

  const runCheck = async () => {
    try {
      const res = await api.post("/jobs/check-deadlines/run");
      const s = res.data.summary;
      toast.success(`Checked ${s.checked} claims · ${s.reminders} reminders · ${s.timeBarred} time-barred`);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (loading) return <Spinner />;
  const items = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Time-bar reminders run every day at 08:00 and are also sent by email when mail is configured."
        actions={
          <>
            {["engineer", "admin"].includes(user.role) && (
              <button type="button" className="btn-secondary" onClick={runCheck}>
                Run deadline check now
              </button>
            )}
            {data?.unreadCount > 0 && (
              <button type="button" className="btn-secondary" onClick={markAll}>
                Mark all read
              </button>
            )}
          </>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="You're all caught up" text="New claims, status changes and deadline reminders show up here." />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li
              key={n._id}
              className={`card flex items-start justify-between gap-3 border-l-4 p-4 ${LEVEL[n.level] || "border-l-slate-300"} ${n.read ? "opacity-70" : ""}`}
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{n.title}</p>
                {n.message && <p className="mt-0.5 whitespace-pre-line text-sm text-slate-600">{n.message}</p>}
                <p className="mt-1 text-xs text-slate-500">
                  {fmtDateTime(n.createdAt)}
                  {n.project?.name ? ` · ${n.project.name}` : ""}
                  {n.claim?._id && (
                    <>
                      {" · "}
                      <Link
                        to={`/claims/${n.claim._id}`}
                        className="font-medium text-brand-700 hover:underline"
                        onClick={() => !n.read && api.patch(`/notifications/${n._id}/read`).catch(() => {})}
                      >
                        Open claim
                      </Link>
                    </>
                  )}
                </p>
              </div>
              <button type="button" className="btn-ghost p-1.5" onClick={() => remove(n._id)} aria-label="Delete notification">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
