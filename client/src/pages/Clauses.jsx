import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Pencil, Scale, TriangleAlert } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { Field, Modal, PageHeader, Spinner } from "../components/ui";

export default function Clauses() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data, loading, reload } = useFetch("/clauses");
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const canEdit = ["engineer", "admin"].includes(user.role);
  const openNo = params.get("open");

  const detail = useFetch(openNo ? `/clauses/${encodeURIComponent(openNo)}` : null, [openNo]);

  if (loading) return <Spinner />;
  const clauses = data?.data || [];
  const tbc = clauses.filter((c) => c.title.startsWith("TBC")).length;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/clauses/${encodeURIComponent(edit.clauseNo)}`, {
        title: edit.title,
        summary: edit.summary,
        category: edit.category,
        timeBarDays: edit.timeBarDays === "" ? null : Number(edit.timeBarDays),
      });
      toast.success(`Clause ${edit.clauseNo} saved`);
      setEdit(null);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="SBD 02 clauses"
        subtitle="Clauses referenced by the checklist. Time-bars here set every claim's notice deadline."
      />

      {tbc > 0 && (
        <div className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {tbc} clause titles are marked "TBC". SBD 02 numbering differs from FIDIC 1999, so confirm each title and time-bar
            against the CIDA SBD 02 document{canEdit ? " and update them here" : ""}. Claims without a clause time-bar use 28 days.
          </p>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Clause</th>
              <th>Title</th>
              <th>Category</th>
              <th>Time-bar</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {clauses.map((c) => (
              <tr key={c.clauseNo}>
                <td className="font-semibold">
                  <button type="button" className="text-brand-700 hover:underline" onClick={() => setParams({ open: c.clauseNo })}>
                    {c.clauseNo}
                  </button>
                </td>
                <td className={c.title.startsWith("TBC") ? "text-slate-400" : ""}>
                  {c.title}
                  {c.summary && <span className="block text-xs text-slate-500">{c.summary}</span>}
                </td>
                <td className="text-slate-600">{c.category || "-"}</td>
                <td className="whitespace-nowrap">{c.timeBarDays ? `${c.timeBarDays} days` : <span className="text-slate-400">Not set</span>}</td>
                <td>
                  {canEdit && (
                    <button type="button" className="btn-ghost p-1.5" onClick={() => setEdit({ ...c, timeBarDays: c.timeBarDays ?? "" })} aria-label={`Edit clause ${c.clauseNo}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(openNo)} title={`Clause ${openNo || ""}`} onClose={() => setParams({})}>
        {detail.loading || !detail.data ? (
          <Spinner />
        ) : (
          <div className="space-y-3 text-sm">
            <p className="font-medium">{detail.data.data.title}</p>
            {detail.data.data.summary && <p className="text-slate-600">{detail.data.data.summary}</p>}
            <p className="text-slate-600">Time-bar: {detail.data.data.timeBarDays ? `${detail.data.data.timeBarDays} days` : "not set"}</p>
            <div>
              <p className="mb-1 flex items-center gap-1.5 font-medium">
                <Scale className="h-4 w-4" /> Case studies citing this clause ({detail.data.caseStudies.length})
              </p>
              <ul className="space-y-1.5">
                {detail.data.caseStudies.map((cs) => (
                  <li key={cs._id} className="rounded-lg bg-slate-50 px-3 py-2">
                    <span className="block font-medium">{cs.claimType}</span>
                    <span className="text-xs text-slate-500">
                      {cs.project} · {cs.country} · stage {cs.ribaStage}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(edit)} title={`Edit clause ${edit?.clauseNo || ""}`} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Title (as in SBD 02)">
              <input className="input" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            </Field>
            <Field label="Summary">
              <textarea className="input" rows={3} value={edit.summary || ""} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <input className="input" value={edit.category || ""} onChange={(e) => setEdit({ ...edit, category: e.target.value })} />
              </Field>
              <Field label="Time-bar (days)" hint="Empty = no time-bar">
                <input className="input" type="number" min="1" value={edit.timeBarDays} onChange={(e) => setEdit({ ...edit, timeBarDays: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end">
              <button className="btn-primary" disabled={busy}>
                {busy ? "Saving..." : "Save clause"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
