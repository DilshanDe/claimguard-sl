import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Download, FileWarning, Plus, Search } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { EmptyState, Modal, PageHeader, Spinner, StatusBadge } from "../components/ui";
import ClaimForm from "../components/ClaimForm";
import { CLAIM_STATUSES } from "../utils/constants";
import { daysLeftLabel, daysLeftTone, fmtDate, fmtLKR } from "../utils/format";
import { claimRegisterPdf } from "../utils/pdfLazy";

export default function Claims() {
  const { id } = useParams();
  const navigate = useNavigate();
  const projectReq = useFetch(`/projects/${id}`);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const qs = new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) }).toString();
  const claimsReq = useFetch(`/projects/${id}/claims${qs ? `?${qs}` : ""}`);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (projectReq.loading) return <Spinner />;
  if (projectReq.error) return <div className="card p-6 text-sm text-red-700">{projectReq.error}</div>;

  const project = projectReq.data.data;
  const myRole = projectReq.data.myRole;
  const canCreate = ["engineer", "contractor", "admin"].includes(myRole);
  const claims = claimsReq.data?.data || [];

  const create = async (payload) => {
    setBusy(true);
    try {
      const res = await api.post(`/projects/${id}/claims`, payload);
      toast.success("Claim logged");
      navigate(`/claims/${res.data.data._id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Claim register"
        subtitle={
          <>
            <Link to={`/projects/${id}`} className="text-brand-700 hover:underline">
              {project.name}
            </Link>{" "}
            · notices, time-bars and the Engineer's determinations
          </>
        }
        actions={
          <>
            <button type="button" className="btn-secondary" disabled={!claims.length} onClick={() => claimRegisterPdf({ project, claims })}>
              <Download className="h-4 w-4" /> PDF
            </button>
            {canCreate && (
              <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Log claim event
              </button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Search title or description" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {CLAIM_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {claimsReq.loading ? (
        <Spinner />
      ) : claims.length === 0 ? (
        <EmptyState
          icon={FileWarning}
          title={status || q ? "No claims match" : "No claims logged"}
          text="Log a claim event as soon as it happens so the notice deadline is tracked."
          action={
            canCreate && !status && !q && (
              <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Log claim event
              </button>
            )
          }
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Claim</th>
                <th>Stage</th>
                <th>Clauses</th>
                <th>Event</th>
                <th>Notice deadline</th>
                <th className="text-right">EOT</th>
                <th className="text-right">Cost</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c._id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/claims/${c._id}`)}>
                  <td>
                    <Link to={`/claims/${c._id}`} className="font-medium text-slate-900 hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                      {c.title}
                    </Link>
                    <span className="block text-xs text-slate-500">
                      {c.claimType} · by {c.createdBy?.name || "-"}
                    </span>
                  </td>
                  <td>{c.ribaStage ?? "-"}</td>
                  <td className="whitespace-nowrap text-slate-600">{c.clauses.join(", ") || "-"}</td>
                  <td className="whitespace-nowrap">{fmtDate(c.eventDate)}</td>
                  <td className="whitespace-nowrap">
                    {fmtDate(c.noticeDeadline)}
                    {c.status === "Notice Pending" && (
                      <span className={`block text-xs font-semibold ${daysLeftTone(c.daysLeft)}`}>{daysLeftLabel(c.daysLeft)}</span>
                    )}
                  </td>
                  <td className="text-right">{c.eotDays || 0} d</td>
                  <td className="whitespace-nowrap text-right">{fmtLKR(c.costAmount)}</td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="Log claim event" onClose={() => setOpen(false)} wide>
        <ClaimForm defaultStage={project.currentRibaStage} onSubmit={create} busy={busy} submitLabel="Log claim" />
      </Modal>
    </div>
  );
}
