import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlarmClock, ArrowRight, FileText, FileWarning, ListChecks, Trash2, UserPlus } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { MetricCard, PageHeader, Spinner, StageBadge, StageBar, StatusBadge, Tabs } from "../components/ui";
import StageChart from "../components/StageChart";
import ProjectForm from "../components/ProjectForm";
import { RIBA_STAGES, ROLE_LABELS } from "../utils/constants";
import { daysLeftLabel, daysLeftTone, fmtDate, fmtLKRShort } from "../utils/format";

function Overview({ project, canEdit, onStageChange }) {
  const { data, loading } = useFetch(`/projects/${project._id}/stats`, [project.currentRibaStage]);
  if (loading) return <Spinner />;
  const s = data?.data;
  if (!s) return null;

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base">RIBA stage {project.currentRibaStage}: {RIBA_STAGES[project.currentRibaStage]?.name}</h2>
            <p className="text-xs text-slate-500">
              Traditional stage: {RIBA_STAGES[project.currentRibaStage]?.traditional.join(" / ")}
            </p>
          </div>
          {canEdit && (
            <select
              className="input w-auto"
              value={project.currentRibaStage}
              onChange={(e) => onStageChange(Number(e.target.value))}
              aria-label="Change RIBA stage"
            >
              {RIBA_STAGES.map((st) => (
                <option key={st.no} value={st.no}>
                  Move to stage {st.no}
                </option>
              ))}
            </select>
          )}
        </div>
        <StageBar current={project.currentRibaStage} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Open claims" value={s.totals.openClaims} hint={`${s.totals.claims} logged`} />
        <MetricCard label="EOT requested" value={`${s.totals.eotRequested} d`} hint={`${s.totals.eotGranted} d granted`} />
        <MetricCard label="Cost claimed" value={fmtLKRShort(s.totals.costClaimed)} hint={`${fmtLKRShort(s.totals.costGranted)} granted`} />
        <MetricCard label="Checks handled" value={`${s.checks.done}/${s.checks.total}`} hint={`${s.checks.percent}% up to stage ${s.currentRibaStage}`} />
      </div>

      {s.nextCheck && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/50 p-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Next check · stage {s.nextCheck.ribaStage}</p>
            <p className="mt-1 text-sm text-slate-800">{s.nextCheck.description}</p>
            <p className="mt-0.5 text-xs text-slate-500">SBD 02 Cl. {s.nextCheck.clauses.join(", ")}</p>
          </div>
          <Link to={`/projects/${project._id}/wizard?stage=${s.nextCheck.ribaStage}`} className="btn-primary">
            Open wizard <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card p-4 lg:col-span-3">
          <h2 className="text-base">Claims by RIBA stage</h2>
          <p className="mb-2 text-xs text-slate-500">
            Pre-contract {s.split.prePercent}% · post-contract {s.split.postPercent}% (paper: {s.split.paperPrePercent}% / {s.split.paperPostPercent}%)
          </p>
          <StageChart rows={s.byStage} />
        </div>
        <div className="card p-4 lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-base">
            <AlarmClock className="h-4 w-4 text-amber-600" /> Time-bar alerts
          </h2>
          {s.upcomingDeadlines.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No notice deadlines in the next 30 days.</p>
          ) : (
            <ul className="space-y-2">
              {s.upcomingDeadlines.map((d) => (
                <li key={d._id}>
                  <Link to={`/claims/${d._id}`} className="block rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
                    <div className="flex justify-between gap-2">
                      <span className="text-sm font-medium">{d.title}</span>
                      <span className={`shrink-0 text-xs font-semibold ${daysLeftTone(d.daysLeft)}`}>{daysLeftLabel(d.daysLeft)}</span>
                    </div>
                    <span className="text-xs text-slate-500">
                      Cl. {d.clauses.join(", ") || "-"} · due {fmtDate(d.noticeDeadline)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 text-base">Claims by status</h2>
          {Object.keys(s.byStatus).length === 0 ? (
            <p className="text-sm text-slate-500">No claims logged yet.</p>
          ) : (
            <ul className="space-y-2">
              {Object.entries(s.byStatus).map(([status, n]) => (
                <li key={status} className="flex items-center justify-between">
                  <StatusBadge status={status} />
                  <span className="text-sm font-semibold">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-base">Most cited clauses</h2>
          {s.topClauses.length === 0 ? (
            <p className="text-sm text-slate-500">No claims logged yet.</p>
          ) : (
            <ul className="space-y-2">
              {s.topClauses.map((c) => (
                <li key={c.clauseNo} className="flex items-center justify-between text-sm">
                  <Link to={`/clauses?open=${c.clauseNo}`} className="font-medium text-brand-700 hover:underline">
                    Clause {c.clauseNo}
                  </Link>
                  <span className="font-semibold">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Team({ project, canEdit, onChange }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contractor");
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post(`/projects/${project._id}/members`, { email, role });
      onChange(res.data.data);
      setEmail("");
      toast.success("Member added");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (userId) => {
    if (!window.confirm("Remove this member from the project?")) return;
    try {
      await api.delete(`/projects/${project._id}/members/${userId}`);
      const res = await api.get(`/projects/${project._id}`);
      onChange(res.data.data);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const rows = [
    { user: project.engineer, role: "engineer", lead: true },
    ...project.members.filter((m) => m.user),
  ];

  return (
    <div className="space-y-4">
      <div className="card overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Project role</th>
              {canEdit && <th className="w-16" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.user._id}>
                <td className="font-medium">
                  {m.user.name}
                  {m.lead && <span className="badge ml-2 bg-brand-50 text-brand-800">Lead Engineer</span>}
                </td>
                <td className="text-slate-600">{m.user.email}</td>
                <td>{ROLE_LABELS[m.role]}</td>
                {canEdit && (
                  <td>
                    {!m.lead && (
                      <button type="button" className="btn-ghost p-1.5 text-red-600" onClick={() => remove(m.user._id)} aria-label="Remove">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <form onSubmit={add} className="card flex flex-wrap items-end gap-3 p-4">
          <label className="min-w-[220px] flex-1">
            <span className="label">Add a registered user by email</span>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contractor@company.lk" />
          </label>
          <label>
            <span className="label">Role</span>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="contractor">Contractor</option>
              <option value="employer">Employer</option>
              <option value="engineer">Engineer (assistant)</option>
            </select>
          </label>
          <button className="btn-primary" disabled={busy}>
            <UserPlus className="h-4 w-4" /> Add
          </button>
        </form>
      )}
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, setData } = useFetch(`/projects/${id}`);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner />;
  if (error) return <div className="card p-6 text-sm text-red-700">{error}</div>;

  const project = data.data;
  const myRole = data.myRole;
  const canEdit = ["engineer", "admin"].includes(myRole);
  const setProject = (p) => setData({ ...data, data: p });

  const changeStage = async (stage) => {
    try {
      const res = await api.patch(`/projects/${id}/stage`, { stage });
      setProject({ ...project, currentRibaStage: res.data.data.currentRibaStage });
      toast.success(`Moved to stage ${stage}`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const save = async (payload) => {
    setBusy(true);
    try {
      const res = await api.patch(`/projects/${id}`, payload);
      setProject({ ...project, ...res.data.data, engineer: project.engineer, members: project.members });
      toast.success("Project saved");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${project.name}" with all its claims and action plans? This cannot be undone.`)) return;
    try {
      await api.delete(`/projects/${id}`);
      toast.success("Project deleted");
      navigate("/projects");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={project.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StageBadge stage={project.currentRibaStage} />
            <span>{project.location || "No location"}</span>
            <span>·</span>
            <span>{project.contractType}</span>
            <span>·</span>
            <span>You: {ROLE_LABELS[myRole]}</span>
          </span>
        }
        actions={
          <>
            {canEdit && (
              <Link to={`/projects/${id}/wizard`} className="btn-primary">
                <ListChecks className="h-4 w-4" /> Checklist wizard
              </Link>
            )}
            <Link to={`/projects/${id}/claims`} className="btn-secondary">
              <FileWarning className="h-4 w-4" /> Claim register
            </Link>
            <Link to={`/projects/${id}/master-plan`} className="btn-secondary">
              <FileText className="h-4 w-4" /> Master plan
            </Link>
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "team", label: "Team" },
          ...(canEdit ? [{ value: "settings", label: "Settings" }] : []),
        ]}
      />

      {tab === "overview" && <Overview project={project} canEdit={canEdit} onStageChange={changeStage} />}
      {tab === "team" && <Team project={project} canEdit={canEdit} onChange={setProject} />}
      {tab === "settings" && canEdit && (
        <div className="space-y-4">
          <div className="card p-5">
            <ProjectForm key={project.updatedAt} initial={project} onSubmit={save} busy={busy} />
          </div>
          <div className="card flex flex-wrap items-center justify-between gap-3 border-red-200 p-5">
            <div>
              <p className="font-medium text-slate-900">Delete project</p>
              <p className="text-sm text-slate-500">Removes its claims, documents and action plans.</p>
            </div>
            <button type="button" className="btn-danger" onClick={remove}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
