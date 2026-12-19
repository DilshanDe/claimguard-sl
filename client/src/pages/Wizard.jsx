import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
} from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { Drawer, EmptyState, PageHeader, Spinner, StageBar } from "../components/ui";
import { ITEM_STATUSES, PRIORITIES, RIBA_STAGES } from "../utils/constants";
import { fmtDate, toInputDate } from "../utils/format";
import { stagePlanPdf } from "../utils/pdfLazy";

const PRIORITY_STYLE = {
  High: "bg-red-50 text-red-700",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-slate-100 text-slate-600",
};

function Clarification({ check, open, onClose }) {
  const [clauses, setClauses] = useState([]);

  useEffect(() => {
    if (!open || !check) return;
    Promise.all(
      check.clauses.map((no) =>
        api
          .get(`/clauses/${encodeURIComponent(no)}`)
          .then((r) => r.data.data)
          .catch(() => ({ clauseNo: no, title: "Not in the clause list" }))
      )
    ).then(setClauses);
  }, [open, check]);

  if (!check) return null;
  return (
    <Drawer open={open} title={`Clarification · ${check.code}`} onClose={onClose}>
      <p className="mb-4 text-sm text-slate-600">{check.description}</p>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">SBD 02 clauses</h3>
      <ul className="mb-5 space-y-2">
        {clauses.map((c) => (
          <li key={c.clauseNo} className="rounded-lg border border-slate-200 p-3">
            <p className="text-sm font-medium">
              Clause {c.clauseNo} · {c.title}
            </p>
            {c.summary && <p className="mt-1 text-xs text-slate-600">{c.summary}</p>}
            <p className="mt-1 text-xs text-slate-500">
              Time-bar: {c.timeBarDays ? `${c.timeBarDays} days` : "not set (default 28 days)"}
            </p>
          </li>
        ))}
      </ul>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Case studies</h3>
      {check.caseStudies?.length ? (
        <ul className="space-y-2">
          {check.caseStudies.map((cs) => (
            <li key={cs._id} className="rounded-lg bg-slate-50 p-3 text-sm">
              <p className="font-medium">{cs.project}</p>
              <p className="text-xs text-slate-600">
                {cs.claimType} · {cs.country} · Cl. {cs.clauses.join(", ")}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No linked case study.</p>
      )}
      <Link to={`/case-studies?clause=${check.clauses[0] || ""}`} className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
        Search the case study library
      </Link>
    </Drawer>
  );
}

function ActivityForm({ onAdd, busy }) {
  const [f, setF] = useState({ activity: "", owner: "", dueDate: "", priority: "Medium" });
  const submit = async (e) => {
    e.preventDefault();
    const ok = await onAdd(f);
    if (ok) setF({ activity: "", owner: "", dueDate: "", priority: "Medium" });
  };
  return (
    <form onSubmit={submit} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-12">
      <input
        className="input sm:col-span-5"
        required
        placeholder="Action to reduce this claim risk"
        value={f.activity}
        onChange={(e) => setF({ ...f, activity: e.target.value })}
      />
      <input className="input sm:col-span-2" placeholder="Owner" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} />
      <input className="input sm:col-span-2" type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} aria-label="Due date" />
      <select className="input sm:col-span-2" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Priority">
        {PRIORITIES.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
      <button className="btn-primary sm:col-span-1" disabled={busy} aria-label="Add activity">
        <Plus className="h-4 w-4" />
      </button>
    </form>
  );
}

function ItemRow({ item, onUpdate, onDelete, locked }) {
  return (
    <tr>
      <td className="font-medium text-slate-800">{item.activity}</td>
      <td className="text-slate-600">{item.owner || "-"}</td>
      <td className="whitespace-nowrap">
        {locked ? (
          fmtDate(item.dueDate)
        ) : (
          <input
            type="date"
            className="input py-1"
            value={toInputDate(item.dueDate)}
            onChange={(e) => onUpdate(item._id, { dueDate: e.target.value })}
            aria-label="Due date"
          />
        )}
      </td>
      <td>
        <span className={`badge ${PRIORITY_STYLE[item.priority]}`}>{item.priority}</span>
      </td>
      <td>
        <select
          className="input min-w-[8.5rem] py-1"
          value={item.status}
          disabled={locked}
          onChange={(e) => onUpdate(item._id, { status: e.target.value })}
          aria-label="Status"
        >
          {ITEM_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </td>
      <td>
        {!locked && (
          <button type="button" className="btn-ghost p-1.5 text-red-600" onClick={() => onDelete(item._id)} aria-label="Delete activity">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  );
}

export default function Wizard() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const projectReq = useFetch(`/projects/${id}`);
  const project = projectReq.data?.data;

  const stage = params.get("stage") !== null ? Number(params.get("stage")) : project?.currentRibaStage;
  const planReq = useFetch(project !== undefined && stage !== undefined ? `/projects/${id}/plans/${stage}` : null, [stage]);

  const [index, setIndex] = useState(0);
  const [review, setReview] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIndex(0);
    setReview(false);
  }, [stage]);

  const plan = planReq.data?.data;
  const checks = useMemo(() => planReq.data?.checks || [], [planReq.data]);
  const progress = planReq.data?.progress;
  const check = checks[index];

  const itemsFor = (checkId) => (plan?.items || []).filter((i) => i.check && (i.check._id || i.check) === checkId);
  const isSkipped = (checkId) => (plan?.skippedChecks || []).some((c) => (c._id || c) === checkId);
  const isHandled = (checkId) => itemsFor(checkId).length > 0 || isSkipped(checkId);

  const applyPlan = (newPlan) => {
    const handled = new Set([
      ...newPlan.items.filter((i) => i.check).map((i) => i.check._id || i.check),
      ...newPlan.skippedChecks.map((c) => c._id || c),
    ]);
    planReq.setData({
      ...planReq.data,
      data: newPlan,
      progress: {
        handledChecks: handled.size,
        totalChecks: checks.length,
        percent: checks.length ? Math.round((handled.size / checks.length) * 100) : 0,
      },
    });
  };

  const call = async (fn, success) => {
    setBusy(true);
    try {
      const res = await fn();
      applyPlan(res.data.data);
      if (success) toast.success(success);
      return true;
    } catch (err) {
      toast.error(errMsg(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const base = `/projects/${id}/plans/${stage}`;
  const addItem = (f) => call(() => api.post(`${base}/items`, { ...f, check: check._id }), "Activity added");
  const updateItem = (itemId, body) => call(() => api.patch(`${base}/items/${itemId}`, body));
  const deleteItem = (itemId) => call(() => api.delete(`${base}/items/${itemId}`));
  const toggleSkip = () =>
    call(() => api.post(`${base}/skip`, { check: check._id, skip: !isSkipped(check._id) })).then(
      (ok) => ok && !isSkipped(check._id) && next()
    );
  const complete = () => call(() => api.post(`${base}/complete`), `Stage ${stage} plan completed`);
  const reopen = () => call(() => api.post(`${base}/reopen`), "Plan reopened");

  const next = () => {
    if (index < checks.length - 1) setIndex(index + 1);
    else setReview(true);
  };
  const goStage = (s) => setParams({ stage: String(s) });

  if (projectReq.error) return <div className="card p-6 text-sm text-red-700">{projectReq.error}</div>;
  if (planReq.error) return <div className="card p-6 text-sm text-red-700">{planReq.error}</div>;
  if (projectReq.loading || planReq.loading || !planReq.data) return <Spinner />;

  const locked = Boolean(plan?.completed);
  const stageInfo = RIBA_STAGES[stage];

  return (
    <div>
      <PageHeader
        title="Checklist wizard"
        subtitle={
          <>
            <Link to={`/projects/${id}`} className="text-brand-700 hover:underline">
              {project.name}
            </Link>{" "}
            · Figure 2 action plan flow
          </>
        }
        actions={
          <Link to={`/projects/${id}/master-plan`} className="btn-secondary">
            Master plan <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="card mb-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">1 · Identify your project stage</p>
            <p className="font-semibold text-slate-900">
              Stage {stage}: {stageInfo?.name}
              {locked && <span className="badge ml-2 bg-emerald-50 text-emerald-700">Plan completed</span>}
            </p>
          </div>
          <div className="text-right text-sm">
            <span className="font-semibold">{progress?.handledChecks ?? 0}</span>
            <span className="text-slate-500"> / {progress?.totalChecks ?? 0} checks handled</span>
            <div className="mt-1 h-1.5 w-40 rounded-full bg-slate-200">
              <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${progress?.percent || 0}%` }} />
            </div>
          </div>
        </div>
        <StageBar current={project.currentRibaStage} selected={stage} onSelect={goStage} />
        <p className="mt-2 text-xs text-slate-500">Click a segment to plan another stage. Dark segments are stages the project has reached.</p>
      </div>

      {checks.length === 0 ? (
        <EmptyState
          title={`No checks for stage ${stage} yet`}
          text="Add checks for this stage to the seed data (the paper's full 98-check list) and run the seed again."
          action={
            stage < 7 && (
              <button type="button" className="btn-secondary" onClick={() => goStage(stage + 1)}>
                Next stage <ChevronRight className="h-4 w-4" />
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          <aside className="card h-fit p-2">
            <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Checks in stage {stage}</p>
            <ul>
              {checks.map((c, i) => (
                <li key={c._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setIndex(i);
                      setReview(false);
                    }}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm ${
                      !review && i === index ? "bg-brand-50 text-brand-900" : "hover:bg-slate-50"
                    }`}
                  >
                    {isHandled(c._id) ? (
                      <CircleCheck className={`mt-0.5 h-4 w-4 shrink-0 ${isSkipped(c._id) ? "text-slate-400" : "text-emerald-600"}`} />
                    ) : (
                      <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-slate-300" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium">{c.code}</span>
                      <span className="line-clamp-2 block text-xs text-slate-500">{c.claimType}</span>
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => setReview(true)}
                  className={`mt-1 w-full rounded-lg px-2 py-2 text-left text-sm font-medium ${review ? "bg-brand-50 text-brand-900" : "text-brand-700 hover:bg-slate-50"}`}
                >
                  Review stage plan
                </button>
              </li>
            </ul>
          </aside>

          <section className="lg:col-span-3">
            {!review && check && (
              <div className="card p-5">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    2 · Check {index + 1} of {checks.length}
                  </p>
                  {isSkipped(check._id) && <span className="badge bg-slate-100 text-slate-600">Marked not applicable</span>}
                </div>
                <h2 className="mb-1">
                  {check.code} · {check.claimType}
                </h2>
                <p className="text-sm text-slate-700">{check.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {check.clauses.map((c) => (
                    <span key={c} className="badge bg-slate-100 text-slate-700">
                      Cl. {c}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3">
                  <span className="text-sm font-medium text-slate-700">3 · Do you need clarification?</span>
                  <button type="button" className="btn-secondary" onClick={() => setDrawer(true)}>
                    <CircleHelp className="h-4 w-4" /> Clauses and case studies
                  </button>
                </div>

                <div className="mt-5">
                  <p className="mb-2 text-sm font-medium text-slate-700">4 · Activities to reduce the claim impact</p>
                  {itemsFor(check._id).length > 0 && (
                    <div className="mb-3 overflow-x-auto">
                      <table className="table-base">
                        <thead>
                          <tr>
                            <th>Activity</th>
                            <th>Owner</th>
                            <th>Due</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {itemsFor(check._id).map((it) => (
                            <ItemRow key={it._id} item={it} onUpdate={updateItem} onDelete={deleteItem} locked={locked} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {locked ? (
                    <p className="text-sm text-slate-500">This stage plan is completed. Reopen it from the review step to change it.</p>
                  ) : (
                    <ActivityForm onAdd={addItem} busy={busy} />
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
                  <button type="button" className="btn-ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {!locked && itemsFor(check._id).length === 0 && (
                      <button type="button" className="btn-secondary" onClick={toggleSkip} disabled={busy}>
                        <SkipForward className="h-4 w-4" /> {isSkipped(check._id) ? "Undo not applicable" : "Not applicable"}
                      </button>
                    )}
                    <button type="button" className="btn-primary" onClick={next}>
                      {index < checks.length - 1 ? "5 · Next check" : "Review stage plan"} <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {review && (
              <div className="card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">6 · Analyse all activities in the stage</p>
                <h2 className="mb-4">Stage {stage} action plan</h2>
                {(plan?.items || []).length === 0 ? (
                  <p className="text-sm text-slate-500">No activities yet. Go back to the checks and add at least one.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Check</th>
                          <th>Activity</th>
                          <th>Owner</th>
                          <th>Due</th>
                          <th>Priority</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {plan.items.map((it) => (
                          <tr key={it._id}>
                            <td className="whitespace-nowrap font-medium">{it.check?.code}</td>
                            <td>{it.activity}</td>
                            <td>{it.owner || "-"}</td>
                            <td className="whitespace-nowrap">{fmtDate(it.dueDate)}</td>
                            <td>
                              <span className={`badge ${PRIORITY_STYLE[it.priority]}`}>{it.priority}</span>
                            </td>
                            <td>{it.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {plan?.skippedChecks?.length > 0 && (
                  <p className="mt-3 text-xs text-slate-500">
                    Not applicable: {plan.skippedChecks.map((c) => c.code).join(", ")}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={!plan?.items?.length}
                    onClick={() => stagePlanPdf({ project, stage, plan })}
                  >
                    Download stage PDF
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {locked ? (
                      <button type="button" className="btn-secondary" onClick={reopen} disabled={busy}>
                        <RotateCcw className="h-4 w-4" /> Reopen plan
                      </button>
                    ) : (
                      <button type="button" className="btn-primary" onClick={complete} disabled={busy || !plan?.items?.length}>
                        <CircleCheck className="h-4 w-4" /> 7 · Prepare the action plan of the stage
                      </button>
                    )}
                    {stage < 7 ? (
                      <button type="button" className="btn-secondary" onClick={() => goStage(stage + 1)}>
                        8 · Next stage <ChevronRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <Link to={`/projects/${id}/master-plan`} className="btn-secondary">
                        Combine into master plan <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <Clarification check={check} open={drawer} onClose={() => setDrawer(false)} />
    </div>
  );
}
