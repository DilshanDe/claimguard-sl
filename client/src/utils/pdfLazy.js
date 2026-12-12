// Loads jsPDF only when a PDF is requested, keeping the main bundle small
export const stagePlanPdf = async (args) => (await import("./pdf")).stagePlanPdf(args);
export const masterPlanPdf = async (args) => (await import("./pdf")).masterPlanPdf(args);
export const claimRegisterPdf = async (args) => (await import("./pdf")).claimRegisterPdf(args);
