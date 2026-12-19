import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { FolderKanban, MapPin, Plus, Search } from "lucide-react";
import api, { errMsg } from "../api/client";
import useFetch from "../utils/useFetch";
import { useAuth } from "../context/AuthContext";
import { EmptyState, Modal, PageHeader, Spinner, StageBadge, StageBar } from "../components/ui";
import ProjectForm from "../components/ProjectForm";

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, loading } = useFetch("/projects");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const canCreate = ["engineer", "admin"].includes(user.role);
  const open = params.get("new") === "1" && canCreate;
  const close = () => setParams({});

  const create = async (payload) => {
    setBusy(true);
    try {
      const res = await api.post("/projects", payload);
      toast.success("Project created");
      navigate(`/projects/${res.data.data._id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;
  const list = (data?.data || []).filter((p) =>
    `${p.name} ${p.location || ""}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Each project has its own RIBA stage, action plans and claim register."
        actions={
          canCreate && (
            <button type="button" className="btn-primary" onClick={() => setParams({ new: "1" })}>
              <Plus className="h-4 w-4" /> New project
            </button>
          )
        }
      />

      {(data?.data || []).length > 0 && (
        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {(data?.data || []).length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={canCreate ? "Create your first project" : "No projects yet"}
          text={canCreate ? "Projects hold the checklist, action plans and claims." : "The project Engineer can add you with your email."}
          action={
            canCreate && (
              <button type="button" className="btn-primary" onClick={() => setParams({ new: "1" })}>
                <Plus className="h-4 w-4" /> New project
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <Link key={p._id} to={`/projects/${p._id}`} className="card block p-4 transition hover:border-brand-300 hover:shadow-sm">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{p.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3 w-3" /> {p.location || "No location"} · {p.contractType}
                  </p>
                </div>
                <StageBadge stage={p.currentRibaStage} />
              </div>
              <StageBar current={p.currentRibaStage} />
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  <span className="font-semibold text-slate-900">{p.openClaims}</span> open claims
                </span>
                <span className={`badge ${p.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {p.status}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={open} title="New project" onClose={close} wide>
        <ProjectForm onSubmit={create} submitLabel="Create project" busy={busy} />
      </Modal>
    </div>
  );
}
