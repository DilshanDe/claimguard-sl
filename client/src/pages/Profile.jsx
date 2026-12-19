import { useState } from "react";
import toast from "react-hot-toast";
import api, { errMsg } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Field, PageHeader } from "../components/ui";
import { ROLE_LABELS } from "../utils/constants";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, organization: user.organization || "" });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);

  const save = async (body, done) => {
    setBusy(true);
    try {
      const res = await api.patch("/auth/me", body);
      setUser(res.data.user);
      toast.success("Saved");
      if (done) done();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" subtitle={`${user.email} · ${ROLE_LABELS[user.role]}`} />

      <form
        className="card space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(form);
        }}
      >
        <Field label="Full name">
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Organisation">
          <input className="input" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
        </Field>
        <div className="flex justify-end">
          <button className="btn-primary" disabled={busy}>
            Save profile
          </button>
        </div>
      </form>

      <form
        className="card mt-4 space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(pw, () => setPw({ currentPassword: "", newPassword: "" }));
        }}
      >
        <h2 className="text-base">Change password</h2>
        <Field label="Current password">
          <input className="input" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        </Field>
        <Field label="New password" hint="At least 6 characters">
          <input className="input" type="password" minLength={6} required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        </Field>
        <div className="flex justify-end">
          <button className="btn-primary" disabled={busy}>
            Change password
          </button>
        </div>
      </form>
    </div>
  );
}
