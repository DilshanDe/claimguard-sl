import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { BookOpen, Plus, Search } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { EmptyState, Field, Modal, PageHeader, Spinner, StageBadge } from "../components/ui";
import { RIBA_STAGES } from "../utils/constants";

const EMPTY = { project: "", country: "Sri Lanka", claimType: "", ribaStage: 5, clauses: "", summary: "", outcome: "" };

export default function CaseStudies() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [query, setQuery] = useState(q);
  const stage = params.get("stage") || "";
  const clause = params.get("clause") || "";
  const country = params.get("country") || "";

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const qs = new URLSearchParams({
    ...(stage && { stage }),
    ...(clause && { clause }),
    ...(country && { country }),
    ...(query && { q: query }),
  }).toString();
  const list = useFetch(`/case-studies${qs ? `?${qs}` : ""}`);
  const clauses = useFetch("/clauses");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);

  const canAdd = ["engineer", "admin"].includes(user.role);
  const setFilter = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next);
  };

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/case-studies", { ...form, ribaStage: Number(form.ribaStage) });
      toast.success("Case study added");
      setOpen(false);
      setForm(EMPTY);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const items = list.data?.data || [];

  return (
    <div>
      <PageHeader
        title="Case study library"
        subtitle="Claim situations from the IRC 2026 paper (Sri Lanka and Oman) and your own projects."
        actions={
          canAdd && (
            <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Add case study
            </button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Search project or claim" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={stage} onChange={(e) => setFilter("stage", e.target.value)} aria-label="Stage">
          <option value="">All stages</option>
          {RIBA_STAGES.map((s) => (
            <option key={s.no} value={s.no}>
              Stage {s.no}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={clause} onChange={(e) => setFilter("clause", e.target.value)} aria-label="Clause">
          <option value="">All clauses</option>
          {(clauses.data?.data || []).map((c) => (
            <option key={c.clauseNo} value={c.clauseNo}>
              Cl. {c.clauseNo}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={country} onChange={(e) => setFilter("country", e.target.value)} aria-label="Country">
          <option value="">All countries</option>
          <option>Sri Lanka</option>
          <option>Oman</option>
          <option>Not stated</option>
        </select>
      </div>

      {list.loading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={BookOpen} title="No case studies match" text="Clear a filter or add a case study from your own project." />
      ) : (
        <>
          <p className="mb-2 text-sm text-slate-500">{items.length} case studies</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((cs) => (
              <button
                key={cs._id}
                type="button"
                onClick={() => setSelected(cs)}
                className="card p-4 text-left transition hover:border-brand-300 hover:shadow-sm"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <StageBadge stage={cs.ribaStage} />
                  <span className="text-xs text-slate-500">{cs.country}</span>
                </div>
                <p className="font-medium text-slate-900">{cs.claimType}</p>
                <p className="mt-1 text-sm text-slate-600">{cs.project}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {cs.clauses.map((c) => (
                    <span key={c} className="badge bg-slate-100 text-slate-700">
                      Cl. {c}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <Modal open={Boolean(selected)} title={selected?.claimType || ""} onClose={() => setSelected(null)}>
        {selected && (
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">Project</dt>
              <dd>{selected.project}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs font-medium text-slate-500">Country</dt>
                <dd>{selected.country}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">RIBA stage</dt>
                <dd>
                  {selected.ribaStage} · {RIBA_STAGES[selected.ribaStage]?.name}
                </dd>
              </div>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">SBD 02 clauses</dt>
              <dd>{selected.clauses.join(", ")}</dd>
            </div>
            {selected.summary && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Summary</dt>
                <dd>{selected.summary}</dd>
              </div>
            )}
            {selected.outcome && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Outcome</dt>
                <dd>{selected.outcome}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-medium text-slate-500">Source</dt>
              <dd className="text-slate-600">{selected.source || "-"}</dd>
            </div>
          </dl>
        )}
      </Modal>

      <Modal open={open} title="Add case study" onClose={() => setOpen(false)} wide>
        <form onSubmit={add} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Project">
              <input className="input" required value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })} />
            </Field>
          </div>
          <Field label="Claim situation">
            <input className="input" required value={form.claimType} onChange={(e) => setForm({ ...form, claimType: e.target.value })} />
          </Field>
          <Field label="Country">
            <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </Field>
          <Field label="RIBA stage">
            <select className="input" value={form.ribaStage} onChange={(e) => setForm({ ...form, ribaStage: e.target.value })}>
              {RIBA_STAGES.map((s) => (
                <option key={s.no} value={s.no}>
                  Stage {s.no} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Clauses" hint="Comma separated, e.g. 8.4, 20.1">
            <input className="input" value={form.clauses} onChange={(e) => setForm({ ...form, clauses: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Summary">
              <textarea className="input" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Outcome">
              <textarea className="input" rows={2} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end sm:col-span-2">
            <button className="btn-primary" disabled={busy}>
              {busy ? "Saving..." : "Add case study"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
