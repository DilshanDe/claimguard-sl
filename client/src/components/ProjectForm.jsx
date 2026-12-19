import { useState } from "react";
import { Field } from "./ui";
import { CONTRACT_TYPES, RIBA_STAGES, TRADITIONAL_TO_RIBA } from "../utils/constants";
import { toInputDate } from "../utils/format";

const EMPTY = {
  name: "",
  description: "",
  projectType: "Building",
  contractType: "Measurement",
  location: "",
  contractSum: "",
  startDate: "",
  timeForCompletion: "",
  currentRibaStage: 0,
};

/** Create / edit form. onSubmit(payload) must return a promise. */
export default function ProjectForm({ initial, onSubmit, submitLabel = "Save", busy }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...(initial || {}),
    startDate: toInputDate(initial?.startDate),
  }));
  const [traditional, setTraditional] = useState("");

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const pickTraditional = (label) => {
    setTraditional(label);
    const hit = TRADITIONAL_TO_RIBA.find((t) => t.label === label);
    if (hit) setForm((f) => ({ ...f, currentRibaStage: hit.stage }));
  };

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      contractSum: form.contractSum === "" ? 0 : Number(form.contractSum),
      timeForCompletion: form.timeForCompletion === "" ? undefined : Number(form.timeForCompletion),
      currentRibaStage: Number(form.currentRibaStage),
      startDate: form.startDate || undefined,
    });
  };

  return (
    <form id="project-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Project name">
          <input className="input" required value={form.name} onChange={set("name")} placeholder="Building Complex for Department of Anatomy" />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Description">
          <textarea className="input" rows={2} value={form.description || ""} onChange={set("description")} />
        </Field>
      </div>
      <Field label="Project type">
        <input className="input" value={form.projectType || ""} onChange={set("projectType")} placeholder="Building, Road, Bridge..." />
      </Field>
      <Field label="Contract type">
        <select className="input" value={form.contractType} onChange={set("contractType")}>
          {CONTRACT_TYPES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="Location">
        <input className="input" value={form.location || ""} onChange={set("location")} />
      </Field>
      <Field label="Contract sum (Rs)">
        <input className="input" type="number" min="0" value={form.contractSum} onChange={set("contractSum")} />
      </Field>
      <Field label="Start date">
        <input className="input" type="date" value={form.startDate} onChange={set("startDate")} />
      </Field>
      <Field label="Time for completion (days)">
        <input className="input" type="number" min="0" value={form.timeForCompletion || ""} onChange={set("timeForCompletion")} />
      </Field>
      <Field label="Traditional stage (optional)" hint="Picks the RIBA stage from Table 1">
        <select className="input" value={traditional} onChange={(e) => pickTraditional(e.target.value)}>
          <option value="">Choose...</option>
          {TRADITIONAL_TO_RIBA.map((t) => (
            <option key={t.label} value={t.label}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Current RIBA stage">
        <select className="input" value={form.currentRibaStage} onChange={set("currentRibaStage")}>
          {RIBA_STAGES.map((s) => (
            <option key={s.no} value={s.no}>
              Stage {s.no} · {s.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
