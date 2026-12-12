import { useState } from "react";
import useFetch from "../utils/useFetch";
import { Field } from "./ui";
import { CLAIM_TYPES, RIBA_STAGES } from "../utils/constants";
import { toInputDate } from "../utils/format";

/** Create / edit a claim. onSubmit(payload) returns a promise. */
export default function ClaimForm({ initial, defaultStage = 5, onSubmit, busy, submitLabel = "Save claim" }) {
  const { data } = useFetch("/clauses");
  const clauses = data?.data || [];
  const [form, setForm] = useState(() => ({
    title: initial?.title || "",
    claimType: initial?.claimType || "EOT",
    description: initial?.description || "",
    eventDate: toInputDate(initial?.eventDate) || toInputDate(new Date()),
    ribaStage: initial?.ribaStage ?? defaultStage,
    eotDays: initial?.eotDays ?? "",
    costAmount: initial?.costAmount ?? "",
    clauses: initial?.clauses || [],
  }));

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleClause = (no) =>
    setForm((f) => ({
      ...f,
      clauses: f.clauses.includes(no) ? f.clauses.filter((c) => c !== no) : [...f.clauses, no],
    }));

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      ribaStage: Number(form.ribaStage),
      eotDays: form.eotDays === "" ? 0 : Number(form.eotDays),
      costAmount: form.costAmount === "" ? 0 : Number(form.costAmount),
    });
  };

  const timeBarHint = () => {
    const bars = clauses.filter((c) => form.clauses.includes(c.clauseNo) && c.timeBarDays).map((c) => c.timeBarDays);
    const days = bars.length ? Math.min(...bars) : 28;
    if (!form.eventDate) return "";
    const d = new Date(form.eventDate);
    d.setDate(d.getDate() + days);
    return `Notice deadline: ${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} (${days} days${
      bars.length ? "" : ", default"
    })`;
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Claim title">
          <input className="input" required value={form.title} onChange={set("title")} placeholder="EOT for Ditwa cyclone" />
        </Field>
      </div>
      <Field label="Claim type">
        <select className="input" value={form.claimType} onChange={set("claimType")}>
          {CLAIM_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field label="Event date" hint={timeBarHint()}>
        <input className="input" type="date" required value={form.eventDate} onChange={set("eventDate")} />
      </Field>
      <Field label="RIBA stage">
        <select className="input" value={form.ribaStage} onChange={set("ribaStage")}>
          {RIBA_STAGES.map((s) => (
            <option key={s.no} value={s.no}>
              Stage {s.no} · {s.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="EOT (days)">
          <input className="input" type="number" min="0" value={form.eotDays} onChange={set("eotDays")} />
        </Field>
        <Field label="Cost (Rs)">
          <input className="input" type="number" min="0" value={form.costAmount} onChange={set("costAmount")} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <span className="label">SBD 02 clauses</span>
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
          {clauses.map((c) => {
            const on = form.clauses.includes(c.clauseNo);
            return (
              <button
                type="button"
                key={c.clauseNo}
                title={c.title}
                onClick={() => toggleClause(c.clauseNo)}
                className={`badge cursor-pointer ${on ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                {c.clauseNo}
                {c.timeBarDays ? ` · ${c.timeBarDays}d` : ""}
              </button>
            );
          })}
        </div>
      </div>
      <div className="sm:col-span-2">
        <Field label="Description">
          <textarea className="input" rows={3} value={form.description} onChange={set("description")} placeholder="What happened, when, and its effect on time or cost" />
        </Field>
      </div>
      <div className="flex justify-end sm:col-span-2">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
