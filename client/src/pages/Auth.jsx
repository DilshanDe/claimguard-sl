import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ShieldCheck } from "lucide-react";
import { errMsg } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Field } from "../components/ui";

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-10 text-brand-50 lg:flex">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="font-semibold">ClaimGuard SL</span>
        </div>
        <div>
          <p className="max-w-md text-3xl font-semibold leading-tight text-white">
            Stop claims before they become disputes.
          </p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-100">
            A stage-based checklist and action plan for the Engineer, built on CIDA 2007 (SBD 02) and the RIBA Plan
            of Work 2020.
          </p>
        </div>
        <p className="text-xs text-brand-200">Based on IRC 2026 Paper ID 469 · KDU Faculty of Built Environment and Spatial Sciences</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <h1>{title}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
          {children}
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate("/");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your ClaimGuard account."
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <input
            className="input"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="name@company.lk"
          />
        </Field>
        <Field label="Password">
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <div className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
        Demo (after <code>npm run seed</code>): engineer@claimguard.lk / Password123
      </div>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "engineer", organization: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(form);
      toast.success("Account created");
      navigate("/");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthShell
      title="Create an account"
      subtitle="Engineers create projects; employers and contractors are added to them."
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name">
          <input className="input" required value={form.name} onChange={set("name")} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" required value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Password" hint="At least 6 characters">
          <input className="input" type="password" minLength={6} required value={form.password} onChange={set("password")} />
        </Field>
        <Field label="Role">
          <select className="input" value={form.role} onChange={set("role")}>
            <option value="engineer">Engineer (Quantity Surveyor)</option>
            <option value="employer">Employer</option>
            <option value="contractor">Contractor</option>
          </select>
        </Field>
        <Field label="Organisation (optional)">
          <input className="input" value={form.organization} onChange={set("organization")} />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Creating..." : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
