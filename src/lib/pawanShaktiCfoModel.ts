export type ScenarioId = 'conservative' | 'base' | 'growth';

export interface CfoAssumptions {
  scenario: ScenarioId;
  openingVerifiedCash: number;
  founderInitialCapital: number;
  founderMonthlySalary: number;
  asp100W: number;
  asp300W: number;
  asp500W: number;
  asp1000W: number;
  channelCommissionPct: number;
  warrantyPct: number;
  discountAndReturnsPct: number;
  institutionalDsoDays: number;
  inventoryHoldingDays: number;
  payableDays: number;
  waccPct: number;
}

export const DEFAULT_CFO_ASSUMPTIONS: CfoAssumptions = {
  scenario: 'base',
  openingVerifiedCash: 0,
  founderInitialCapital: 250000,
  founderMonthlySalary: 0,
  asp100W: 35000,
  asp300W: 58000,
  asp500W: 85000,
  asp1000W: 145000,
  channelCommissionPct: 0.1,
  warrantyPct: 0.03,
  discountAndReturnsPct: 0.04,
  institutionalDsoDays: 60,
  inventoryHoldingDays: 45,
  payableDays: 15,
  waccPct: 0.22,
};

export interface ProductEconomicsRow {
  id: 'ps100' | 'ps300' | 'ps500' | 'ps1000';
  name: string;
  ratedWatts: number;
  trlStatus: string;
  asp: number;
  rawBom: number;
  totalUnitCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  siteMeanWindMs: number;
  capacityFactorPct: number;
  availabilityPct: number;
  aepKwhYr: number;
  installedCapex: number;
  annualOm: number;
  displacedTariffInr: number;
  paybackYears: number;
  lcoeInrKwh: number;
}

export interface AnnualFinancialRow {
  year: string;
  capacityUnits: number;
  unitsSold: number;
  netRevenue: number;
  commissions: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  opex: number;
  ebitda: number;
  depreciation: number;
  interest: number;
  tax: number;
  pat: number;
  operatingCashFlow: number;
  capex: number;
  financingCashFlow: number;
  endingCash: number;
  balanceSheetDiff: number;
  breakEvenUnits: number;
  breakEvenAchieved: boolean;
}

export interface MonthlyCashRow {
  month: string;
  unitsSold: number;
  openingCash: number;
  cashInflows: number;
  cashOutflows: number;
  closingCash: number;
  status: 'OK' | 'LOW BUFFER' | 'CASH SHORTFALL';
}

export interface FundingPipelineItem {
  id: string;
  source: string;
  type: 'Founder Equity' | 'Govt Grant' | 'Grant + Debenture' | 'Equity';
  status: 'Approved' | 'Identified' | 'Eligibility Checked' | 'Planned';
  requested: number;
  approved: number;
  disbursed: number;
  notes: string;
}

export const FUNDING_PIPELINE: FundingPipelineItem[] = [
  {
    id: 'f-founder',
    source: 'Founder Seed Commitment',
    type: 'Founder Equity',
    status: 'Approved',
    requested: 250000,
    approved: 250000,
    disbursed: 250000,
    notes: 'Provisional TRL 5 bench commitment (requires bank proof).',
  },
  {
    id: 'f-prayas',
    source: 'NIDHI-PRAYAS (DST)',
    type: 'Govt Grant',
    status: 'Identified',
    requested: 1000000,
    approved: 0,
    disbursed: 0,
    notes: 'Up to ₹10L–₹20L for hardware prototype MVP; not yet applied.',
  },
  {
    id: 'f-rkvy',
    source: 'RKVY-RAFTAAR (Agri-CleanTech)',
    type: 'Govt Grant',
    status: 'Identified',
    requested: 2500000,
    approved: 0,
    disbursed: 0,
    notes: 'Up to ₹25L seed grant via R-ABI incubator for agri clean-tech.',
  },
  {
    id: 'f-sisfs',
    source: 'Startup India Seed Fund (SISFS)',
    type: 'Grant + Debenture',
    status: 'Eligibility Checked',
    requested: 2000000,
    approved: 0,
    disbursed: 0,
    notes: 'Requires Pvt Ltd incorporation & DPIIT recognition (<2 yrs).',
  },
  {
    id: 'f-angel',
    source: 'Angel / Seed Round (Target)',
    type: 'Equity',
    status: 'Planned',
    requested: 5000000,
    approved: 0,
    disbursed: 0,
    notes: 'Contingent on TRL 5/6 >=1Hz P-v CSV & signed pilot LOIs.',
  },
];

const SCENARIO_FACTORS: Record<
  ScenarioId,
  { cap: number; demand: number; bom: number; dso: number; opex: number; eqY1: number; eqY2: number; grY1: number; grY2: number }
> = {
  conservative: { cap: 0.8, demand: 0.65, bom: 1.12, dso: 1.3, opex: 1.05, eqY1: 1500000, eqY2: 2500000, grY1: 0, grY2: 500000 },
  base: { cap: 1.0, demand: 1.0, bom: 1.0, dso: 1.0, opex: 1.0, eqY1: 2500000, eqY2: 4000000, grY1: 1000000, grY2: 1500000 },
  growth: { cap: 1.2, demand: 1.35, bom: 0.9, dso: 0.85, opex: 1.15, eqY1: 3500000, eqY2: 6000000, grY1: 1500000, grY2: 2000000 },
};

export function computeProductEconomics(a: CfoAssumptions): ProductEconomicsRow[] {
  const f = SCENARIO_FACTORS[a.scenario];
  const specs = [
    {
      id: 'ps100' as const,
      name: 'PS-100 (100 W)',
      ratedWatts: 100,
      trlStatus: 'TRL 4 Benchtop',
      asp: a.asp100W,
      rawBom: 22150,
      convAndOther: 4400,
      instPlusBos: 19500,
      annualOm: 2200,
      wind: 4.0,
      cf: 0.14,
      avail: 0.95,
      tariff: 9.0,
    },
    {
      id: 'ps300' as const,
      name: 'PS-300 (300 W)',
      ratedWatts: 300,
      trlStatus: 'TRL 3 Concept',
      asp: a.asp300W,
      rawBom: 39450,
      convAndOther: 6700,
      instPlusBos: 29500,
      annualOm: 3800,
      wind: 4.2,
      cf: 0.15,
      avail: 0.95,
      tariff: 9.0,
    },
    {
      id: 'ps500' as const,
      name: 'PS-500 (500 W)',
      ratedWatts: 500,
      trlStatus: 'TRL 2-3 Concept',
      asp: a.asp500W,
      rawBom: 60450,
      convAndOther: 9250,
      instPlusBos: 39000,
      annualOm: 5500,
      wind: 4.5,
      cf: 0.17,
      avail: 0.96,
      tariff: 10.0,
    },
    {
      id: 'ps1000' as const,
      name: 'PS-1000 (1 kW)',
      ratedWatts: 1000,
      trlStatus: 'TRL 2 Concept',
      asp: a.asp1000W,
      rawBom: 105900,
      convAndOther: 15000,
      instPlusBos: 58000,
      annualOm: 9000,
      wind: 4.8,
      cf: 0.19,
      avail: 0.96,
      tariff: 12.0,
    },
  ];

  return specs.map((s) => {
    const scrap = s.rawBom * 0.03;
    const warranty = s.asp * a.warrantyPct;
    const totalUnitCogs = Math.round((s.rawBom + scrap) * f.bom + s.convAndOther + warranty);
    const grossProfit = s.asp - totalUnitCogs;
    const grossMarginPct = s.asp > 0 ? grossProfit / s.asp : 0;
    const aepKwhYr = Number((s.ratedWatts * 8.76 * s.cf * s.avail).toFixed(1));
    const installedCapex = s.asp + s.instPlusBos;
    const annualVal = aepKwhYr * s.tariff;
    const paybackYears = Number((installedCapex / Math.max(1, annualVal - s.annualOm)).toFixed(1));
    const life = s.ratedWatts >= 500 ? 12 : 10;
    const lcoeInrKwh = Number(((installedCapex + s.annualOm * life) / (aepKwhYr * life)).toFixed(2));
    return {
      id: s.id,
      name: s.name,
      ratedWatts: s.ratedWatts,
      trlStatus: s.trlStatus,
      asp: s.asp,
      rawBom: s.rawBom,
      totalUnitCogs,
      grossProfit,
      grossMarginPct,
      siteMeanWindMs: s.wind,
      capacityFactorPct: s.cf,
      availabilityPct: s.avail,
      aepKwhYr,
      installedCapex,
      annualOm: s.annualOm,
      displacedTariffInr: s.tariff,
      paybackYears,
      lcoeInrKwh,
    };
  });
}

export function runPawanShaktiModel(a: CfoAssumptions) {
  const f = SCENARIO_FACTORS[a.scenario];
  const products = computeProductEconomics(a);
  const cogsById = {
    ps100: products[0].totalUnitCogs,
    ps300: products[1].totalUnitCogs,
    ps500: products[2].totalUnitCogs,
    ps1000: products[3].totalUnitCogs,
  };
  const aspById = {
    ps100: a.asp100W,
    ps300: a.asp300W,
    ps500: a.asp500W,
    ps1000: a.asp1000W,
  };

  // Monthly M1..M24 capacity & demand
  const monthly: MonthlyCashRow[] = [];
  let y1Units = 0;
  let y1NetRev = 0;
  let y1Comm = 0;
  let y1Cogs = 0;
  let y2Units = 0;
  let y2NetRev = 0;
  let y2Comm = 0;
  let y2Cogs = 0;

  // Annual OPEX & CAPEX baselines matching workbook
  const personnelY = [
    1182000 + a.founderMonthlySalary * 12,
    2440800 + a.founderMonthlySalary * 12 * 1.08,
    3497472 + a.founderMonthlySalary * 12 * 1.1664,
    3777270 + a.founderMonthlySalary * 12 * 1.2597,
    4079451 + a.founderMonthlySalary * 12 * 1.3605,
  ];
  const rdY = [410000, 830000, 800000, 600000, 580000];
  const sgAndAY = [440000, 760000, 1260000, 1800000, 2280000];
  const opexY = personnelY.map((p, i) => Math.round(p + rdY[i] + sgAndAY[i] * f.opex));
  const capexY = [430000, 260000, 770000, 0, 0];
  const depY = [85500, 133500, 229333, 229333, 196833];
  const debtDrawY = [0, 500000, 1000000, 0, 0];

  let prevNetRev = 0;
  let runningCash = a.openingVerifiedCash;

  for (let m = 1; m <= 24; m++) {
    const baseCap = m <= 6 ? 5 : m <= 18 ? 30 : 160;
    const effCap = Math.round(baseCap * f.cap);
    const leads = m <= 6 ? 4 : m <= 18 ? 12 + (m - 6) * 2 : 40 + (m - 18) * 6;
    const demos = Math.round(leads * 0.5);
    const pilots = m <= 3 ? 0 : Math.round(demos * 0.35);
    const demand = m <= 3 ? 0 : Math.round(pilots * f.demand * 1.8);
    const sold = Math.min(demand, effCap);

    const mix = m <= 8 ? [1, 0, 0] : m <= 12 ? [0.7, 0.3, 0] : m <= 18 ? [0.5, 0.3, 0.2] : [0.35, 0.3, 0.25];
    const u100 = Math.round(sold * mix[0]);
    const u300 = Math.round(sold * mix[1]);
    const u500 = Math.round(sold * mix[2]);
    const u1000 = Math.max(0, sold - u100 - u300 - u500);

    const hwRev = u100 * aspById.ps100 + u300 * aspById.ps300 + u500 * aspById.ps500 + u1000 * aspById.ps1000;
    const instRev = u100 * 4500 + u300 * 7500 + u500 * 11000 + u1000 * 18000;
    const battRev = 0.3 * (u100 * 14000 + u300 * 24000 + u500 * 36000 + u1000 * 58000);
    const amcRev = 0.05 * hwRev;
    const grossRev = hwRev + instRev + battRev + amcRev;
    const netRev = grossRev * (1 - a.discountAndReturnsPct);
    const comm = hwRev * a.channelCommissionPct;
    const cogs =
      u100 * cogsById.ps100 +
      u300 * cogsById.ps300 +
      u500 * cogsById.ps500 +
      u1000 * cogsById.ps1000 +
      0.72 * battRev +
      0.45 * instRev +
      0.35 * amcRev;

    if (m <= 12) {
      y1Units += sold;
      y1NetRev += netRev;
      y1Comm += comm;
      y1Cogs += cogs;

      const inflows = (m === 1 ? a.founderInitialCapital + f.eqY1 + f.grY1 : 0) + (m === 1 ? 0 : prevNetRev);
      const outflows = comm + cogs + opexY[0] / 12 + (m === 2 ? capexY[0] : 0);
      const closing = runningCash + inflows - outflows;
      monthly.push({
        month: `M${m}`,
        unitsSold: sold,
        openingCash: Math.round(runningCash),
        cashInflows: Math.round(inflows),
        cashOutflows: Math.round(outflows),
        closingCash: Math.round(closing),
        status: closing < 0 ? 'CASH SHORTFALL' : closing < 200000 ? 'LOW BUFFER' : 'OK',
      });
      runningCash = closing;
      prevNetRev = netRev;
    } else {
      y2Units += sold;
      y2NetRev += netRev;
      y2Comm += comm;
      y2Cogs += cogs;
    }
  }

  // Annual Y1..Y5 linked statements
  const annual: AnnualFinancialRow[] = [];
  let cashBal = a.openingVerifiedCash;
  let prevNwc = 0;
  let prevDebt = 0;
  let lossCarry = 0;
  let grossFa = 0;
  let accDep = 0;
  let paidInEq = a.openingVerifiedCash;
  let grantRes = 0;
  let retEarn = 0;

  const capFactorsY = [f.cap, f.cap, f.cap, a.scenario === 'conservative' ? 0.95 : a.scenario === 'base' ? 1.25 : 1.6, a.scenario === 'conservative' ? 1.1 : a.scenario === 'base' ? 1.5 : 2.0];

  for (let y = 1; y <= 5; y++) {
    const idx = y - 1;
    let capUnits = 0;
    let unitsSold = 0;
    let netRev = 0;
    let comm = 0;
    let cogs = 0;

    if (y === 1) {
      capUnits = 6 * Math.round(5 * f.cap) + 6 * Math.round(30 * f.cap);
      unitsSold = y1Units;
      netRev = y1NetRev;
      comm = y1Comm;
      cogs = y1Cogs;
    } else if (y === 2) {
      capUnits = 6 * Math.round(30 * f.cap) + 6 * Math.round(160 * f.cap);
      unitsSold = y2Units;
      netRev = y2NetRev;
      comm = y2Comm;
      cogs = y2Cogs;
    } else {
      capUnits = Math.round(160 * 12 * capFactorsY[idx]);
      const util = y === 3 ? 0.72 : y === 4 ? 0.82 : 0.88;
      const scenUtil = a.scenario === 'conservative' ? 0.75 : a.scenario === 'base' ? 1.0 : 1.1;
      unitsSold = Math.min(Math.round(capUnits * util * scenUtil), capUnits);
      const u100 = Math.round(unitsSold * 0.3);
      const u300 = Math.round(unitsSold * 0.3);
      const u500 = Math.round(unitsSold * 0.25);
      const u1000 = Math.max(0, unitsSold - u100 - u300 - u500);
      const hwRev = u100 * aspById.ps100 + u300 * aspById.ps300 + u500 * aspById.ps500 + u1000 * aspById.ps1000;
      const instRev = u100 * 4500 + u300 * 7500 + u500 * 11000 + u1000 * 18000;
      const battRev = 0.35 * (u100 * 14000 + u300 * 24000 + u500 * 36000 + u1000 * 58000);
      const amcRev = 0.07 * hwRev;
      netRev = (hwRev + instRev + battRev + amcRev) * (1 - a.discountAndReturnsPct);
      comm = hwRev * a.channelCommissionPct;
      const eco = y === 3 ? 0.95 : y === 4 ? 0.91 : 0.88;
      cogs =
        (u100 * cogsById.ps100 + u300 * cogsById.ps300 + u500 * cogsById.ps500 + u1000 * cogsById.ps1000) * eco +
        0.72 * battRev +
        0.45 * instRev +
        0.35 * amcRev;
    }

    const gp = netRev - comm - cogs;
    const ebitda = gp - opexY[idx];
    const dep = depY[idx];
    const ebit = ebitda - dep;

    const draw = debtDrawY[idx];
    const repay = Math.round(prevDebt * 0.25);
    const closeDebt = prevDebt + draw - repay;
    const interest = Math.round(((prevDebt + closeDebt) / 2) * 0.11);
    const pbt = ebit - interest;
    const taxable = Math.max(0, pbt - lossCarry);
    lossCarry = Math.max(0, lossCarry - pbt);
    const tax = Math.round(taxable * 0.2517);
    const pat = pbt - tax;

    // Working capital
    const blendedDso = (0.5 * 15 + 0.5 * a.institutionalDsoDays) * f.dso;
    const ar = (netRev / 365) * blendedDso;
    const inv = (cogs / 365) * a.inventoryHoldingDays;
    const ap = (cogs / 365) * a.payableDays;
    const nwc = ar + inv - ap;
    const chgNwc = nwc - prevNwc;

    const cfo = pat + dep - chgNwc;
    const cfi = -capexY[idx];
    const eqIn = y === 1 ? a.founderInitialCapital + f.eqY1 : y === 2 ? f.eqY2 : 0;
    const grIn = y === 1 ? f.grY1 : y === 2 ? f.grY2 : 0;
    const debtNet = draw - repay;
    const cff = eqIn + grIn + debtNet;

    cashBal = cashBal + cfo + cfi + cff;
    grossFa += capexY[idx];
    accDep += dep;
    const netFa = grossFa - accDep;
    paidInEq += eqIn;
    grantRes += grIn;
    retEarn += pat;

    const totalAssets = cashBal + ar + inv + netFa;
    const totalLiabEq = ap + closeDebt + paidInEq + grantRes + retEarn;
    const bsDiff = Math.round((totalAssets - totalLiabEq) * 100) / 100;

    const contribPerUnit = unitsSold > 0 ? gp / unitsSold : 0;
    const beUnits = contribPerUnit > 0 ? Math.ceil(opexY[idx] / contribPerUnit) : 0;

    annual.push({
      year: `Y${y}`,
      capacityUnits: capUnits,
      unitsSold,
      netRevenue: Math.round(netRev),
      commissions: Math.round(comm),
      cogs: Math.round(cogs),
      grossProfit: Math.round(gp),
      grossMarginPct: netRev > 0 ? gp / netRev : 0,
      opex: Math.round(opexY[idx]),
      ebitda: Math.round(ebitda),
      depreciation: dep,
      interest,
      tax,
      pat: Math.round(pat),
      operatingCashFlow: Math.round(cfo),
      capex: capexY[idx],
      financingCashFlow: Math.round(cff),
      endingCash: Math.round(cashBal),
      balanceSheetDiff: bsDiff,
      breakEvenUnits: beUnits,
      breakEvenAchieved: unitsSold >= beUnits && beUnits > 0,
    });

    prevNwc = nwc;
    prevDebt = closeDebt;
  }

  const committedCapital = FUNDING_PIPELINE.filter((p) => p.status === 'Approved').reduce((s, p) => s + p.approved, 0);
  const pipelineCapital = FUNDING_PIPELINE.filter((p) => p.status !== 'Approved').reduce((s, p) => s + p.requested, 0);

  return {
    products,
    annual,
    monthly,
    committedCapital,
    pipelineCapital,
    fiveYearRevenue: annual.reduce((s, r) => s + r.netRevenue, 0),
    fiveYearEbitda: annual.reduce((s, r) => s + r.ebitda, 0),
    fiveYearPat: annual.reduce((s, r) => s + r.pat, 0),
    maxBsDiff: Math.max(...annual.map((r) => Math.abs(r.balanceSheetDiff))),
  };
}

export function buildInvestorSummaryMarkdown(a: CfoAssumptions): string {
  const m = runPawanShaktiModel(a);
  const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const lines = [
    `# PAWAN SHAKTI — 1-Page Financial & Technical Summary (${a.scenario.toUpperCase()} SCENARIO)`,
    ``,
    `> **Disclosure:** Unaudited management planning model. Incorporation status: Unverified/Pending. Technical baseline: TRL 4 benchtop (REV_E simulation 0.342 m², Cp 0.228 @ 2 m/s, 0.8 m/s start are simulated targets, not yet field-certified).`,
    ``,
    `## 1. 5-Year Financial Summary (INR)`,
    `| Year | Units Sold | Net Revenue | Gross Margin | EBITDA | PAT | Ending Cash | BE Achieved |`,
    `|---|---:|---:|---:|---:|---:|---:|:---:|`,
    ...m.annual.map(
      (r) =>
        `| ${r.year} | ${r.unitsSold} | ${fmt(r.netRevenue)} | ${(r.grossMarginPct * 100).toFixed(1)}% | ${fmt(r.ebitda)} | ${fmt(r.pat)} | ${fmt(r.endingCash)} | ${r.breakEvenAchieved ? 'YES' : 'NO'} |`
    ),
    ``,
    `## 2. Unit Economics (50-Unit Small-Batch Provisional BOM)`,
    `| Product | ASP | Unit COGS | Gross Margin | Site Wind | Capacity Factor | Est. AEP | Customer Payback |`,
    `|---|---:|---:|---:|---:|---:|---:|---:|`,
    ...m.products.map(
      (p) =>
        `| ${p.name} | ${fmt(p.asp)} | ${fmt(p.totalUnitCogs)} | ${(p.grossMarginPct * 100).toFixed(1)}% | ${p.siteMeanWindMs} m/s | ${(p.capacityFactorPct * 100).toFixed(0)}% | ${p.aepKwhYr} kWh/yr | ${p.paybackYears} yrs |`
    ),
    ``,
    `## 3. Capital & Audit Status`,
    `- **Verified Bank Cash:** ${fmt(a.openingVerifiedCash)}`,
    `- **Committed Capital (Approved Only):** ${fmt(m.committedCapital)}`,
    `- **Unapproved Grant / Equity Pipeline (Excluded from Cash):** ${fmt(m.pipelineCapital)}`,
    `- **Balance Sheet Max Reconciliation Diff (Y1–Y5):** ${fmt(m.maxBsDiff)}`,
  ];
  return lines.join('\n');
}
