import { Link } from "react-router-dom";
import { AlarmClock, ArrowRight, FolderKanban, Plus } from "lucide-react";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { EmptyState, MetricCard, PageHeader, Spinner, StageBadge } from "../components/ui";
import StageChart from "../components/StageChart";
import { daysLeftLabel, daysLeftTone, fmtDate, fmtLKRShort } from "../utils/format";

export default function Dashboard() {
  const { user } = useAuth();
  const stats = useFetch("/stats/overview");
  const projects = useFetch("/projects");

  if (stats.loading || projects.loading) return <Spinner />;

  const s = stats.data?.data;
  const list = projects.data?.data || [];
  const canCreate = ["engineer", "admin"].includes(user.role);

  return (
    <div>
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        subtitle="Claims, time-bars and checklist progress across your projects."
        actions={
          canCreate && (
            <Link to="/projects?new=1" className="btn-primary">
              <Plus className="h-4 w-4" /> New project
            </Link>
          )
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={canCreate ? "Create your first project" : "You're not on a project yet"}
          text={
            canCreate
              ? "Set the project's RIBA stage, then walk the checklist to build its action plan."
              : "Ask the project Engineer to add you using your email address."
          }
          action={
            canCreate && (
              <Link to="/projects?new=1" className="btn-primary">
                <Plus className="h-4 w-4" /> New project
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Active projects" value={s?.activeProjects ?? 0} hint={`${s?.projects ?? 0} in total`} />
            <MetricCard label="Open claims" value={s?.openClaims ?? 0} hint={`${s?.claims ?? 0} logged`} />
            <MetricCard label="EOT requested" value={`${s?.eotRequested ?? 0} d`} />
            <MetricCard label="Cost claimed" value={fmtLKRShort(s?.costClaimed)} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <div className="card p-4 lg:col-span-3">
              <h2 className="text-base">Claim potentiality by RIBA stage</h2>
              <p className="mb-2 text-xs text-slate-500">
                Your claims compared with the paper's Table 2 (20 case studies, 98 claim situations).
              </p>
              <StageChart rows={s?.byStage || []} />
            </div>
            <div className="card p-4 lg:col-span-2">
              <h2 className="mb-3 flex items-center gap-2 text-base">
                <AlarmClock className="h-4 w-4 text-amber-600" /> Time-bar alerts
              </h2>
              {(s?.upcomingDeadlines || []).length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No notice deadlines in the next 30 days.</p>
              ) : (
                <ul className="space-y-2">
                  {s.upcomingDeadlines.map((d) => (
                    <li key={d._id}>
                      <Link to={`/claims/${d._id}`} className="block rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-slate-800">{d.title}</span>
                          <span className={`shrink-0 text-xs font-semibold ${daysLeftTone(d.daysLeft)}`}>
                            {daysLeftLabel(d.daysLeft)}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {d.projectName} · due {fmtDate(d.noticeDeadline)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card mt-4">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-base">Your projects</h2>
              <Link to="/projects" className="text-sm font-medium text-brand-700 hover:underline">
                View all
              </Link>
            </div>
            <ul>
              {list.slice(0, 5).map((p) => (
                <li key={p._id} className="border-b border-slate-100 last:border-0">
                  <Link to={`/projects/${p._id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-800">{p.name}</span>
                      <span className="text-xs text-slate-500">{p.location || p.contractType}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <StageBadge stage={p.currentRibaStage} />
                      <span className="hidden text-sm text-slate-600 sm:inline">{p.openClaims} open</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
