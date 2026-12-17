// Approval of a loan request whose criterion version was replaced after submission, or whose
// affiliate changed category after submission.
// Owner decision 2026-12-17 (H-LOAN-APPROVAL-SEALED-CRITERION-001): a submitted request keeps
// the conditions the affiliate signed. Publishing a newer version of the same criterion
// (same lineage, fund, program and segment) never invalidates pending requests.
// Pure functions: no I/O. index.ts performs the reads and supplies the rows.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIVE = new Set(["PUBLISHED", "SCHEDULED"]);
const NUMBERS = ["amount", "paymentCount", "interest", "administrativeFeePerPayment", "administrativeFeeTotal",
  "total", "paymentPerPeriod", "rate", "maxAmount", "maxTerm"];

export const SUBMITTED_RULE_COLUMNS = "id,lineage_id,lifecycle_status,program_id,fund_id,financial_union_code," +
  "financial_employee_category_code,payment_count,available_on";

// Exact row lookup for a stored criterion identity; null when the identity cannot name a row.
export function submittedCriterionLookup(identity) {
  const value = String(identity || "");
  if (value.startsWith("SUPABASE_RULE:")) {
    const id = value.slice("SUPABASE_RULE:".length);
    return UUID.test(id) ? { column: "id", value: id } : null;
  }
  return value ? { column: "legacy_criterion_identity", value } : null;
}

// Owner decision 2026-12-17: a category change after submission does not block the request either
// (same union required). The payroll process, union and category written at approval stay the
// affiliate's current ones; only the signed financial terms are sealed.
export function categoryChangedSinceSubmission(rule, affiliate) {
  return !!rule && !!affiliate && !!rule.financial_union_code && !!rule.financial_employee_category_code &&
    !!affiliate.financial_employee_category_code && affiliate.financial_union_code === rule.financial_union_code &&
    affiliate.financial_employee_category_code !== rule.financial_employee_category_code;
}

// Returns the submitted version and its single live successor, or null when the criterion
// itself no longer exists as such (the caller keeps the CONDITIONS_CHANGED behavior).
// Throws FINANCIAL_PROGRAM_NOT_ELIGIBLE when the affiliate changed union.
export function submittedCriterionVersion({ request, affiliate, historical, versions, runtimeRules }) {
  if (!Array.isArray(historical) || historical.length !== 1) return null;
  const rule = historical[0];
  if (!rule || rule.lifecycle_status !== "EXPIRED" || !rule.lineage_id) return null;
  const live = (Array.isArray(versions) ? versions : []).filter((version) => version.lineage_id === rule.lineage_id &&
    LIVE.has(version.lifecycle_status) && runtimeRules.some((runtime) => runtime.rule_id === version.id));
  if (live.length !== 1) return null;
  const current = live[0];
  if (current.fund_id !== rule.fund_id || current.program_id !== rule.program_id ||
      current.financial_union_code !== rule.financial_union_code ||
      current.financial_employee_category_code !== rule.financial_employee_category_code) return null;
  const runtime = runtimeRules.find((item) => item.rule_id === current.id);
  const submitted = request?.financial_submission_snapshot?.financialResult;
  if (!runtime || !submitted || submitted.fund !== runtime.fund) return null;
  if (affiliate?.financial_union_code !== rule.financial_union_code) throw new Error("FINANCIAL_PROGRAM_NOT_ELIGIBLE");
  return { rule, current, categoryChanged: categoryChangedSinceSubmission(rule, affiliate) };
}

// The signed contract, validated for integrity. Never repriced with today's criterion.
export function sealedSubmittedResult(request, programId) {
  const result = request?.financial_submission_snapshot?.financialResult;
  if (!result || NUMBERS.some((key) => typeof result[key] !== "number" || !Number.isFinite(result[key])) ||
      result.program !== programId || typeof result.fund !== "string" || !result.fund ||
      result.amount !== Number(request.requested_amount) || result.paymentCount !== Number(request.requested_term) ||
      result.paymentPeriod !== request.requested_term_semantics ||
      result.amount <= 0 || result.amount > result.maxAmount || result.paymentCount > result.maxTerm ||
      result.interest < 0 || result.administrativeFeeTotal < 0 || result.rate < 0 ||
      Math.round((result.amount + result.interest + result.administrativeFeeTotal) * 100) !== Math.round(result.total * 100) ||
      Math.abs(result.paymentPerPeriod * result.paymentCount - result.total) > result.paymentCount * 0.01 + 0.005) {
    throw new Error("FINANCIAL_SUBMISSION_CONTRACT_MISMATCH");
  }
  return result;
}
