import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlarmClock, ArrowRight, Gavel, Paperclip, Pencil, Trash2, Upload } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { Modal, PageHeader, Spinner, StageBadge, StatusBadge } from "../components/ui";
import ClaimForm from "../components/ClaimForm";
import { daysLeftLabel, daysLeftTone, fmtDate, fmtDateTime, fmtLKR } from "../utils/format";

function Info({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

export default function ClaimDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, loading, error, setData } = useFetch(`/claims/${id}`);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [det, setDet] = useState({ decision: "Accepted", eotGranted: "", costGranted: "", notes: "" });
  const fileRef = useRef(null);

  if (loading) return <Spinner />;
  if (error) return <div className="card p-6 text-sm text-red-700">{error}</div>;

  const claim = data.data;
  const role = data.myRole;
  const next = data.allowedNextStatuses || [];
  const isEngineer = ["engineer", "admin"].includes(role);
  const isCreator = claim.createdBy?._id === user._id;
  const canEdit = isEngineer || (isCreator && claim.status === "Notice Pending");
  const canUpload = role !== "employer";

  const apply = (res) =>
    setData({
      ...data,
      data: res.data.data,
      allowedNextStatuses: res.data.allowedNextStatuses ?? data.allowedNextStatuses,
    });

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      const res = await fn();
      apply(res);
      if (msg) toast.success(msg);
      return true;
    } catch (err) {
      toast.error(errMsg(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (status) => {
    const ok = await run(() => api.patch(`/claims/${id}/status`, { status, note }), `Moved to ${status}`);
    if (ok) setNote("");
  };

  const determine = (e) => {
    e.preventDefault();
    run(() => api.post(`/claims/${id}/determination`, det), "Determination issued");
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    await run(() => api.post(`/claims/${id}/documents`, fd), "Document uploaded");
    e.target.value = "";
  };

  const removeDoc = (docId) => {
    if (!window.confirm("Delete this document?")) return;
    run(() => api.delete(`/claims/${id}/documents/${docId}`), "Document deleted");
  };

  const save = async (payload) => {
    const ok = await run(() => api.patch(`/claims/${id}`, payload), "Claim updated");
    if (ok) setEditOpen(false);
  };

  const remove = async () => {
    if (!window.confirm("Delete this claim and its documents?")) return;
    try {
      await api.delete(`/claims/${id}`);
      toast.success("Claim deleted");
      navigate(`/projects/${claim.project._id}/claims`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={claim.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={claim.status} />
            <Link to={`/projects/${claim.project._id}/claims`} className="text-brand-700 hover:underline">
              {claim.project.name}
            </Link>
            {claim.ribaStage !== undefined && <StageBadge stage={claim.ribaStage} />}
          </span>
        }
        actions={
          <>
            {canEdit && (
              <button type="button" className="btn-secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </button>
            )}
            {isEngineer && (
              <button type="button" className="btn-danger" onClick={remove}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card p-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Info label="Claim type">{claim.claimType}</Info>
              <Info label="Event date">{fmtDate(claim.eventDate)}</Info>
              <Info label="SBD 02 clauses">{claim.clauses.join(", ") || "-"}</Info>
              <Info label="EOT requested">{claim.eotDays || 0} days</Info>
              <Info label="Cost claimed">{fmtLKR(claim.costAmount)}</Info>
              <Info label="Logged by">
                {claim.createdBy?.name} <span className="text-slate-500">({claim.createdBy?.role})</span>
              </Info>
            </dl>
            {claim.description && <p className="mt-4 whitespace-pre-line border-t border-slate-100 pt-4 text-sm text-slate-700">{claim.description}</p>}
          </div>

          <div className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${claim.status === "Notice Pending" && claim.daysLeft <= 3 ? "border-red-200 bg-red-50/50" : ""}`}>
            <div className="flex items-center gap-3">
              <AlarmClock className={`h-5 w-5 ${daysLeftTone(claim.daysLeft)}`} />
              <div>
                <p className="text-sm font-medium">Notice deadline: {fmtDate(claim.noticeDeadline)}</p>
                <p className={`text-xs font-semibold ${claim.status === "Notice Pending" ? daysLeftTone(claim.daysLeft) : "text-slate-500"}`}>
                  {claim.status === "Notice Pending" ? daysLeftLabel(claim.daysLeft) : "Notice stage passed"}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500">Shortest time-bar of the selected clauses (default 28 days).</p>
          </div>

          <div className="card p-5">
            <h2 className="mb-3 text-base">Move the claim forward</h2>
            {next.length === 0 ? (
              <p className="text-sm text-slate-500">
                {role === "employer" ? "Employers can follow the claim but not change its status." : "No further status change is available to you."}
              </p>
            ) : (
              <>
                <input className="input mb-3" placeholder="Note for the history (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {next.map((s) => (
                    <button key={s} type="button" className="btn-secondary" disabled={busy} onClick={() => changeStatus(s)}>
                      <ArrowRight className="h-4 w-4" /> {s}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base">
              <Gavel className="h-4 w-4" /> Engineer's determination (Cl. 3.4)
            </h2>
            {claim.determination?.decision ? (
              <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Info label="Decision">{claim.determination.decision}</Info>
                <Info label="EOT granted">{claim.determination.eotGranted || 0} days</Info>
                <Info label="Cost granted">{fmtLKR(claim.determination.costGranted)}</Info>
                <Info label="By">
                  {claim.determination.determinedBy?.name}
                  <span className="block text-xs text-slate-500">{fmtDate(claim.determination.determinedAt)}</span>
                </Info>
                {claim.determination.notes && (
                  <div className="col-span-full">
                    <Info label="Reasons">{claim.determination.notes}</Info>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-1 text-sm text-slate-500">No determination yet.</p>
            )}

            {isEngineer && (
              <form onSubmit={determine} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <label>
                  <span className="label">Decision</span>
                  <select className="input" value={det.decision} onChange={(e) => setDet({ ...det, decision: e.target.value })}>
                    <option>Accepted</option>
                    <option>Partially accepted</option>
                    <option>Rejected</option>
                  </select>
                </label>
                <label>
                  <span className="label">EOT granted (days)</span>
                  <input className="input" type="number" min="0" value={det.eotGranted} onChange={(e) => setDet({ ...det, eotGranted: e.target.value })} />
                </label>
                <label>
                  <span className="label">Cost granted (Rs)</span>
                  <input className="input" type="number" min="0" value={det.costGranted} onChange={(e) => setDet({ ...det, costGranted: e.target.value })} />
                </label>
                <label className="sm:col-span-3">
                  <span className="label">Reasons (fair determination after consulting both parties)</span>
                  <textarea className="input" rows={2} value={det.notes} onChange={(e) => setDet({ ...det, notes: e.target.value })} />
                </label>
                <div className="sm:col-span-3">
                  <button className="btn-primary" disabled={busy}>
                    {claim.determination?.decision ? "Revise determination" : "Issue determination"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base">
                <Paperclip className="h-4 w-4" /> Documents
              </h2>
              {canUpload && (
                <>
                  <input ref={fileRef} type="file" className="hidden" onChange={upload} accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt" />
                  <button type="button" className="btn-secondary px-2.5 py-1.5" disabled={busy} onClick={() => fileRef.current?.click()}>
                    <Upload className="h-4 w-4" /> Upload
                  </button>
                </>
              )}
            </div>
            {claim.documents.length === 0 ? (
              <p className="text-sm text-slate-500">Attach notices, letters, site diary pages or photos.</p>
            ) : (
              <ul className="space-y-2">
                {claim.documents.map((d) => (
                  <li key={d._id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                    <a href={d.url} target="_blank" rel="noreferrer" className="min-w-0 text-sm font-medium text-brand-700 hover:underline">
                      <span className="block truncate">{d.name}</span>
                      <span className="block text-xs font-normal text-slate-500">
                        {d.uploadedBy?.name} · {fmtDate(d.uploadedAt)}
                      </span>
                    </a>
                    {(isEngineer || d.uploadedBy?._id === user._id) && (
                      <button type="button" className="btn-ghost p-1 text-red-600" onClick={() => removeDoc(d._id)} aria-label="Delete document">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-3 text-base">History</h2>
            <ol className="relative space-y-4 border-l border-slate-200 pl-4">
              {[...claim.history].reverse().map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
                  <p className="text-sm font-medium text-slate-800">{h.from ? `${h.from} → ${h.to}` : h.to}</p>
                  <p className="text-xs text-slate-500">
                    {h.by?.name || "System"} · {fmtDateTime(h.at)}
                  </p>
                  {h.note && <p className="mt-0.5 text-xs text-slate-600">{h.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <Modal open={editOpen} title="Edit claim" onClose={() => setEditOpen(false)} wide>
        <ClaimForm initial={claim} onSubmit={save} busy={busy} />
      </Modal>
    </div>
  );
}
