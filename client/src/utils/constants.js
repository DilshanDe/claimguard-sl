// RIBA Plan of Work 2020 stages with the traditional stages mapped in Table 1 of the paper
export const RIBA_STAGES = [
  { no: 0, name: "Strategic Definition", short: "Strategic", traditional: ["Client Brief"] },
  { no: 1, name: "Preparation and Briefing", short: "Briefing", traditional: ["Investigation"] },
  { no: 2, name: "Concept Design", short: "Concept", traditional: ["Sketch & Detail Design"] },
  { no: 3, name: "Spatial Coordination", short: "Spatial", traditional: ["Working Drawings"] },
  {
    no: 4,
    name: "Technical Design",
    short: "Technical",
    traditional: ["Preparation of the tender document", "Tendering and tender evaluation", "Negotiation and contract awarding"],
  },
  {
    no: 5,
    name: "Manufacturing and Construction",
    short: "Construction",
    traditional: ["Before the commencement of work", "Execution of the work"],
  },
  { no: 6, name: "Handover", short: "Handover", traditional: ["Maintenance"] },
  { no: 7, name: "Use", short: "Use", traditional: ["Maintenance"] },
];

// Traditional stage -> RIBA stage (used by the project form)
export const TRADITIONAL_TO_RIBA = RIBA_STAGES.flatMap((s) => s.traditional.map((t) => ({ label: t, stage: s.no })))
  // "Maintenance" appears on 6 and 7; keep the first
  .filter((v, i, arr) => arr.findIndex((x) => x.label === v.label) === i);

export const CLAIM_STATUSES = [
  "Notice Pending",
  "Notice Submitted",
  "Particulars Submitted",
  "Under Determination",
  "Agreed",
  "Disputed",
  "Time-barred",
];

export const STATUS_STYLES = {
  "Notice Pending": "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  "Notice Submitted": "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  "Particulars Submitted": "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200",
  "Under Determination": "bg-violet-50 text-violet-800 ring-1 ring-violet-200",
  Agreed: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  Disputed: "bg-red-50 text-red-800 ring-1 ring-red-200",
  "Time-barred": "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
};

export const CLAIM_TYPES = ["EOT", "Cost", "EOT + Cost", "Variation", "Defects", "Contractor default", "Other"];

export const CONTRACT_TYPES = ["Measurement", "Lump Sum", "Cost Reimbursement"];

export const PRIORITIES = ["Low", "Medium", "High"];

export const ITEM_STATUSES = ["Not started", "In progress", "Done", "Not applicable"];

export const ROLE_LABELS = {
  engineer: "Engineer (QS)",
  employer: "Employer",
  contractor: "Contractor",
  admin: "Admin",
};
