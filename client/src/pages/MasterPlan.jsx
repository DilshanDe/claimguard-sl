import { Link, useParams } from "react-router-dom";
import { Download, ListChecks } from "lucide-react";
import useFetch from "../utils/useFetch";
import { EmptyState, MetricCard, PageHeader, Spinner } from "../components/ui";
import { fmtDate } from "../utils/format";
import { masterPlanPdf } from "../utils/pdfLazy";

const PRIORITY_STYLE = {
  High: "bg-red-50 text-red-700",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-slate-100 text-slate-600",
};

export default function MasterPlan() {
  const { id } = useParams();
  const { data, loading, error } = useFetch(`/projects/${id}/master-plan`);

  if (loading) return <Spinner />;
  if (error) return <div className="card p-6 text-sm text-red-700">{error}</div>;

  const { project, summary, sections } = data;

  return (
    <div>
      <PageHeader
        title="Master plan"
        subtitle={
          <>
            <Link to={`/projects/${id}`} className="text-brand-700 hover:underline">
              {project.name}
            </Link>{" "}
            · all stage action plans combined into one project-specific plan
          </>
        }
        actions={
          <>
            <Link to={`/projects/${id}/wizard`} className="btn-secondary">
              <ListChecks className="h-4 w-4" /> Wizard
            </Link>
            <button type="button" className="btn-primary" disabled={!sections.length} onClick={() => masterPlanPdf(data)}>
              <Download className="h-4 w-4" /> Download PDF
            </button>
          </>
        }
      />

      {sections.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No action plans yet"
          text="Walk the checklist wizard for a stage and add activities. Each stage plan appears here."
          action={
            <Link to={`/projects/${id}/wizard`} className="btn-primary">
              Open wizard
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Stages planned" value={summary.stagesWithPlans} hint={`${summary.stagesCompleted} completed`} />
            <MetricCard label="Activities" value={summary.totalActivities} />
            <MetricCard label="Done / in progress" value={`${summary.done} / ${summary.inProgress}`} />
            <MetricCard label="High priority" value={summary.highPriority} />
          </div>

          <div className="space-y-4">
            {sections.map((sec) => (
              <div key={sec.stageNo} className="card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                  <h2 className="text-base">
                    Stage {sec.stageNo} · {sec.stageName}
                  </h2>
                  <div className="flex items-center gap-2">
                    {sec.completed ? (
                      <span className="badge bg-emerald-50 text-emerald-700">Completed {fmtDate(sec.completedAt)}</span>
                    ) : (
                      <span className="badge bg-amber-50 text-amber-700">Draft</span>
                    )}
                    <Link to={`/projects/${id}/wizard?stage=${sec.stageNo}`} className="text-sm font-medium text-brand-700 hover:underline">
                      Edit
                    </Link>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Check</th>
                        <th>Clauses</th>
                        <th>Activity</th>
                        <th>Owner</th>
                        <th>Due</th>
                        <th>Priority</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sec.items.map((i) => (
                        <tr key={i._id}>
                          <td className="whitespace-nowrap">
                            <span className="font-medium">{i.checkCode}</span>
                            <span className="block text-xs text-slate-500">{i.claimType}</span>
                          </td>
                          <td className="whitespace-nowrap text-slate-600">{i.clauses.join(", ")}</td>
                          <td>{i.activity}</td>
                          <td>{i.owner || "-"}</td>
                          <td className="whitespace-nowrap">{fmtDate(i.dueDate)}</td>
                          <td>
                            <span className={`badge ${PRIORITY_STYLE[i.priority]}`}>{i.priority}</span>
                          </td>
                          <td>{i.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
