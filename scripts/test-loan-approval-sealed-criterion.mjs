// H-LOAN-APPROVAL-SEALED-CRITERION-001 — tests for financial-legacy/submitted-criterion.mjs.
// Usage: node scripts/test-loan-approval-sealed-criterion.mjs [unit|cohort] [module-path]
//   unit   : offline cases (default).
//   cohort : read-only production cohort (direct pg, read-only transaction). Prints counts and
//            outcome codes only; never request ids, names or amounts.
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2] || "unit";
const modulePath = process.argv[3] || path.join(root, "supabase/functions/financial-legacy/submitted-criterion.mjs");
const M = await import(pathToFileURL(path.resolve(modulePath)).href);

const LINEAGE = "11111111-1111-4111-8111-111111111111";
const FUND = "22222222-2222-4222-8222-222222222222";
const OLD = "33333333-3333-4333-8333-333333333333";
const NEW = "44444444-4444-4444-8444-444444444444";
const segment = { financial_union_code: "U1", financial_employee_category_code: "C1" };
const historicalRule = (patch = {}) => ({ id: OLD, lineage_id: LINEAGE, lifecycle_status: "EXPIRED", program_id: "caja",
  fund_id: FUND, payment_count: 24, available_on: null, ...segment, ...patch });
const liveVersion = (patch = {}) => ({ id: NEW, lineage_id: LINEAGE, lifecycle_status: "PUBLISHED", program_id: "caja",
  fund_id: FUND, payment_count: 24, available_on: null, ...segment, ...patch });
const runtime = (patch = {}) => [{ rule_id: NEW, fund: "Fondo A", ...patch }];
const signed = (patch = {}) => ({ program: "caja", fund: "Fondo A", amount: 1000, rate: 3, paymentCount: 4,
  paymentPeriod: "quincenal", interest: 120, administrativeFeePerPayment: 15, administrativeFeeTotal: 60,
  total: 1180, paymentPerPeriod: 295, maxAmount: 2000, maxTerm: 24, ...patch });
const request = (patch = {}, result = signed()) => ({ requested_amount: "1000.00", requested_term: "4.00",
  requested_term_semantics: "quincenal", financial_submission_snapshot: { criterion_identity: "SUPABASE_RULE:" + OLD,
    financialResult: result }, ...patch });
const resolve = (over = {}) => M.submittedCriterionVersion({ request: request(), affiliate: { ...segment },
  historical: [historicalRule()], versions: [liveVersion()], runtimeRules: runtime(), ...over });

function unit() {
  const results = [];
  const check = (name, fn) => { fn(); results.push(name); };
  check("lookup: supabase identity", () => assert.deepEqual(M.submittedCriterionLookup("SUPABASE_RULE:" + OLD), { column: "id", value: OLD }));
  check("lookup: legacy identity", () => assert.deepEqual(M.submittedCriterionLookup("CRITERIA_V1:8:ABC"), { column: "legacy_criterion_identity", value: "CRITERIA_V1:8:ABC" }));
  check("lookup: malformed uuid", () => assert.equal(M.submittedCriterionLookup("SUPABASE_RULE:x'; drop"), null));
  check("lookup: empty", () => assert.equal(M.submittedCriterionLookup(""), null));
  check("replaced version resolves", () => { const r = resolve(); assert.equal(r.rule.id, OLD); assert.equal(r.current.id, NEW); });
  check("scheduled successor resolves", () => assert.equal(resolve({ versions: [liveVersion({ lifecycle_status: "SCHEDULED" })] }).current.id, NEW));
  check("not expired (draft) keeps old behavior", () => assert.equal(resolve({ historical: [historicalRule({ lifecycle_status: "DRAFT" })] }), null));
  check("still published but disabled keeps old behavior", () => assert.equal(resolve({ historical: [historicalRule({ lifecycle_status: "PUBLISHED" })] }), null));
  check("ambiguous identity keeps old behavior", () => assert.equal(resolve({ historical: [historicalRule(), historicalRule({ id: NEW })] }), null));
  check("no successor (criterion removed) keeps old behavior", () => assert.equal(resolve({ versions: [] }), null));
  check("successor not in runtime (fund/program off) keeps old behavior", () => assert.equal(resolve({ runtimeRules: [] }), null));
  check("two live successors keep old behavior", () => assert.equal(resolve({ versions: [liveVersion(), liveVersion({ id: OLD.replace("3", "5") })],
    runtimeRules: [...runtime(), { rule_id: OLD.replace("3", "5"), fund: "Fondo A" }] }), null));
  check("successor moved to another fund keeps old behavior", () => assert.equal(resolve({ versions: [liveVersion({ fund_id: OLD })] }), null));
  check("successor moved to another segment keeps old behavior", () => assert.equal(resolve({ versions: [liveVersion({ financial_employee_category_code: "C2" })] }), null));
  check("successor in another program keeps old behavior", () => assert.equal(resolve({ versions: [liveVersion({ program_id: "prestamo" })] }), null));
  check("renamed fund keeps old behavior", () => assert.equal(resolve({ runtimeRules: runtime({ fund: "Fondo B" }) }), null));
  check("affiliate changed category -> resolves as signed (owner decision)", () => { const r = resolve({ affiliate: { ...segment, financial_employee_category_code: "C2" } }); assert.equal(r.current.id, NEW); assert.equal(r.categoryChanged, true); });
  check("same category -> categoryChanged false", () => assert.equal(resolve().categoryChanged, false));
  check("category helper: changed within same union", () => assert.equal(M.categoryChangedSinceSubmission(segment, { ...segment, financial_employee_category_code: "C2" }), true));
  check("category helper: unchanged", () => assert.equal(M.categoryChangedSinceSubmission(segment, { ...segment }), false));
  check("category helper: union changed is not a category change", () => assert.equal(M.categoryChangedSinceSubmission(segment, { financial_union_code: "U2", financial_employee_category_code: "C2" }), false));
  check("category helper: empty codes never count", () => { assert.equal(M.categoryChangedSinceSubmission({ financial_union_code: "U1", financial_employee_category_code: "" }, { ...segment }), false);
    assert.equal(M.categoryChangedSinceSubmission(segment, { financial_union_code: "U1", financial_employee_category_code: "" }), false); });
  check("affiliate changed union -> not eligible", () => assert.throws(() => resolve({ affiliate: { ...segment, financial_union_code: "U2" } }), /FINANCIAL_PROGRAM_NOT_ELIGIBLE/));
  check("sealed: signed contract returned unchanged", () => { const req = request(); assert.equal(M.sealedSubmittedResult(req, "caja"), req.financial_submission_snapshot.financialResult); });
  check("sealed: higher than today's max is kept as signed", () => { const req = request({ requested_amount: "1800.00" }, signed({ amount: 1800, interest: 216, total: 2076, paymentPerPeriod: 519 }));
    assert.equal(M.sealedSubmittedResult(req, "caja").amount, 1800); });
  const tampered = {
    "amount differs from request": signed({ amount: 999 }),
    "term differs from request": signed({ paymentCount: 5 }),
    "period differs": signed({ paymentPeriod: "mensual" }),
    "total inconsistent": signed({ total: 1181 }),
    "per-period inconsistent": signed({ paymentPerPeriod: 300 }),
    "above signed max": signed({ maxAmount: 900 }),
    "term above signed max term": signed({ maxTerm: 3 }),
    "negative interest": signed({ interest: -1, total: 1059 }),
    "missing fund": signed({ fund: "" }),
    "non numeric rate": signed({ rate: "3" }),
    "program differs from rule": signed({ program: "prestamo" }),
  };
  for (const [name, result] of Object.entries(tampered)) check("sealed rejects: " + name, () => assert.throws(() => M.sealedSubmittedResult(request({}, result), "caja"), /FINANCIAL_SUBMISSION_CONTRACT_MISMATCH/));
  check("sealed rejects missing result", () => assert.throws(() => M.sealedSubmittedResult({ financial_submission_snapshot: {} }, "caja"), /FINANCIAL_SUBMISSION_CONTRACT_MISMATCH/));
  return { status: "PASS", mode: "unit", cases: results.length };
}

async function cohort() {
  const require = createRequire(import.meta.url);
  const { query } = require(path.join(root, "scripts/voting-consultas-db.js"));
  const runtimeRows = (await query("select public.get_financial_runtime_rules() rules"))[0].rules;
  const runtimeRules = runtimeRows.map((rule) => ({ rule_id: String(rule.rule_id), fund: String(rule.fund), criterion_identity: String(rule.criterion_identity),
    program_id: String(rule.program_id), financial_union_code: String(rule.financial_union_code || ""), financial_employee_category_code: String(rule.financial_employee_category_code || "") }));
  const requests = await query(`select r.id, r.status, r.requested_amount, r.requested_term, r.requested_term_semantics,
      r.financial_submission_snapshot, a.financial_union_code, a.financial_employee_category_code
    from public.program_requests r join public.affiliates a on a.id=r.affiliate_id
    where r.financial_processing_status is not null and r.financial_approval_snapshot is null
      and r.status in ('requires_financial_processing','in_review') and r.program_id in ('prestamo','caja','nomina')`);
  const rules = await query(`select ${M.SUBMITTED_RULE_COLUMNS.replace("available_on", "available_on::text available_on")}, coalesce(legacy_criterion_identity,'SUPABASE_RULE:'||id::text) identity from public.financial_rules`);
  const outcomes = {};
  const bump = (key) => { outcomes[key] = (outcomes[key] || 0) + 1; };
  for (const request of requests) {
    const identity = request.financial_submission_snapshot?.criterion_identity;
    const selected = runtimeRules.filter((rule) => rule.criterion_identity === identity);
    const affiliate = { financial_union_code: request.financial_union_code, financial_employee_category_code: request.financial_employee_category_code };
    const sealed = (programId) => M.sealedSubmittedResult({ ...request, requested_amount: String(request.requested_amount), requested_term: String(request.requested_term) }, programId);
    if (identity && selected.length === 1) {
      if (!M.categoryChangedSinceSubmission(selected[0], affiliate)) { bump("LIVE_CRITERION_UNCHANGED_PATH"); continue; }
      try { sealed(selected[0].program_id); bump("READY_LIVE_SIGNED_CATEGORY"); } catch (error) { bump(error.message); }
      continue;
    }
    if (!identity || selected.length > 1) { bump("CONDITIONS_CHANGED_UNCHANGED"); continue; }
    const lookup = M.submittedCriterionLookup(identity);
    const historical = lookup ? rules.filter((rule) => (lookup.column === "id" ? rule.id === lookup.value : rule.identity === lookup.value && !String(rule.identity).startsWith("SUPABASE_RULE:"))) : [];
    const lineage = historical.length === 1 ? historical[0].lineage_id : null;
    const versions = rules.filter((rule) => lineage && rule.lineage_id === lineage && ["PUBLISHED", "SCHEDULED"].includes(rule.lifecycle_status));
    try {
      const resolved = M.submittedCriterionVersion({ request, affiliate, historical, versions, runtimeRules });
      if (!resolved) { bump("CONDITIONS_CHANGED_KEPT"); continue; }
      const payment = Number(resolved.rule.payment_count), advance = request.financial_submission_snapshot.financialResult?.administrativeFeeVersion === "ADVANCE_PAYROLL_PERIODS_V1" ||
        resolved.rule.program_id === "prestamo" && payment === 1 && resolved.rule.available_on && resolved.rule.available_on >= "2026-01-01";
      if (advance) { bump("SUBMITTED_VERSION_ADVANCE_PATH"); continue; }
      sealed(resolved.rule.program_id);
      bump(resolved.categoryChanged ? "READY_SUBMITTED_VERSION_CATEGORY_CHANGED" : "READY_SUBMITTED_VERSION");
    } catch (error) { bump(error.message); }
  }
  return { status: "PASS", mode: "cohort", pending: requests.length, outcomes, businessWrites: 0 };
}

const output = mode === "cohort" ? await cohort() : unit();
console.log(JSON.stringify(output));
