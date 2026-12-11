import React, { useMemo, useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, RotateCcw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { db } from '../../db';
import { formatINR } from '../../lib/utils';
import { expensePaise, fromPaise, isValidExpenseRecord } from '../../lib/expensesEngine';
import {
  DEFAULT_CFO_ASSUMPTIONS,
  FUNDING_PIPELINE,
  buildInvestorSummaryMarkdown,
  runPawanShaktiModel,
  type CfoAssumptions,
  type ScenarioId,
} from '../../lib/pawanShaktiCfoModel';
import { Badge } from '../common/Badge';

type CfoSubView = 'dashboard' | 'assumptions' | 'unit' | 'cash12' | 'funding' | 'actuals';

const SETTINGS_KEY = 'pawan_shakti_cfo_assumptions_v1';

export const PawanShaktiCfoWorkspace: React.FC = () => {
  const [assumptions, setAssumptions] = useState<CfoAssumptions>(DEFAULT_CFO_ASSUMPTIONS);
  const [subView, setSubView] = useState<CfoSubView>('dashboard');

  useEffect(() => {
    db.settings.get(SETTINGS_KEY).then((row) => {
      if (row?.value && typeof row.value === 'object') {
        setAssumptions({ ...DEFAULT_CFO_ASSUMPTIONS, ...(row.value as Partial<CfoAssumptions>) });
      }
    });
  }, []);

  const updateAssumptions = (patch: Partial<CfoAssumptions>) => {
    const next = { ...assumptions, ...patch };
    setAssumptions(next);
    void db.settings.put({
      key: SETTINGS_KEY,
      value: next,
      updated_at: new Date().toISOString(),
    });
  };

  const resetAssumptions = () => {
    setAssumptions(DEFAULT_CFO_ASSUMPTIONS);
    void db.settings.put({
      key: SETTINGS_KEY,
      value: DEFAULT_CFO_ASSUMPTIONS,
      updated_at: new Date().toISOString(),
    });
  };

  const model = useMemo(() => runPawanShaktiModel(assumptions), [assumptions]);

  const rawExpenses = useLiveQuery(() => db.expenses.toArray(), []) ?? [];
  const pawanExpenses = useMemo(
    () =>
      rawExpenses.filter(
        (e) =>
          isValidExpenseRecord(e) &&
          (e.area?.toUpperCase().includes('PAWAN') || e.description?.toUpperCase().includes('PAWAN'))
      ),
    [rawExpenses]
  );
  const actualSpentInr = useMemo(
    () => fromPaise(pawanExpenses.reduce((s, e) => s + expensePaise(e), 0)),
    [pawanExpenses]
  );

  const exportInvestorSummary = () => {
    const md = buildInvestorSummaryMarkdown(assumptions);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pawan-shakti-investor-summary-${assumptions.scenario}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const y1 = model.annual[0];
  const y3 = model.annual[2];
  const y5 = model.annual[4];
  const shortfallMonths = model.monthly.filter((m) => m.closingCash < 0).length;

  return (
    <div className="space-y-5">
      {/* Top Bar: Scenario Switcher + Audit Pill + Export */}
      <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-accent)]">
              PAWAN SHAKTI · CFO FINANCIAL ENGINE
            </span>
            <Badge variant={model.maxBsDiff === 0 ? 'emerald' : 'amber'}>
              <ShieldCheck className="w-3 h-3 inline mr-1" />
              BS Diff: ₹{model.maxBsDiff}
            </Badge>
            {shortfallMonths > 0 && (
              <Badge variant="amber">
                <AlertTriangle className="w-3 h-3 inline mr-1" />
                {shortfallMonths} mo cash shortfall in M1–M12
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--hub-muted)]">
            Synced to 34-sheet workbook (<code className="font-mono break-all">docs/financial-model/Pawan_Shakti_Master_Financial_Model.xlsx</code>). Unapproved grants = ₹0 cash.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)] p-0.5" role="group" aria-label="Financial Scenario">
            {(['conservative', 'base', 'growth'] as ScenarioId[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => updateAssumptions({ scenario: s })}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  assumptions.scenario === s
                    ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)]'
                    : 'text-[var(--hub-muted)] hover:text-[var(--hub-ink)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportInvestorSummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)] text-xs font-semibold text-[var(--hub-ink)] hover:border-[var(--hub-accent)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Investor 1-Pager
          </button>
        </div>
      </div>

      {/* Sub-view navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--hub-line)] pb-2">
        {(
          [
            ['dashboard', '5-Year Statements'],
            ['assumptions', 'Assumptions Editor'],
            ['unit', 'Unit Economics (100W–1kW)'],
            ['cash12', '12-Month Cash Flow'],
            ['funding', 'Funding & Grants'],
            ['actuals', 'Actual vs Budget'],
          ] as Array<[CfoSubView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubView(id)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
              subView === id
                ? 'bg-[var(--hub-ink)] text-[var(--hub-bg)]'
                : 'text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-surface)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* VIEW 1: 5-YEAR STATEMENTS */}
      {subView === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4">
              <p className="font-mono text-[11px] uppercase text-[var(--hub-muted)]">Y1 Net Revenue</p>
              <p className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">{formatINR(y1.netRevenue)}</p>
              <p className="text-xs text-[var(--hub-muted)]">{y1.unitsSold} units (cap {y1.capacityUnits})</p>
            </div>
            <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4">
              <p className="font-mono text-[11px] uppercase text-[var(--hub-muted)]">Y3 Break-Even Gate</p>
              <p className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">{formatINR(y3.ebitda)}</p>
              <p className="text-xs text-[var(--hub-muted)]">EBITDA BE: {y3.breakEvenAchieved ? 'YES' : 'NO'} ({y3.breakEvenUnits} u)</p>
            </div>
            <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4">
              <p className="font-mono text-[11px] uppercase text-[var(--hub-muted)]">Y5 Net Revenue</p>
              <p className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">{formatINR(y5.netRevenue)}</p>
              <p className="text-xs text-[var(--hub-muted)]">PAT: {formatINR(y5.pat)}</p>
            </div>
            <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4">
              <p className="font-mono text-[11px] uppercase text-[var(--hub-muted)]">Committed Capital</p>
              <p className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">{formatINR(model.committedCapital)}</p>
              <p className="text-xs text-[var(--hub-muted)]">Pipeline: {formatINR(model.pipelineCapital)}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)]">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[var(--hub-line)] bg-[var(--hub-surface-2)] font-mono text-[11px] uppercase text-[var(--hub-muted)]">
                <tr>
                  <th className="p-3">Metric</th>
                  {model.annual.map((r) => (
                    <th key={r.year} className="p-3 text-right">{r.year}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hub-line)] tabular-nums">
                <tr>
                  <td className="p-3 font-medium">Units Sold (Capped)</td>
                  {model.annual.map((r) => <td key={r.year} className="p-3 text-right">{r.unitsSold} / {r.capacityUnits}</td>)}
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Net Revenue</td>
                  {model.annual.map((r) => <td key={r.year} className="p-3 text-right font-semibold">{formatINR(r.netRevenue)}</td>)}
                </tr>
                <tr>
                  <td className="p-3">Gross Profit (Margin %)</td>
                  {model.annual.map((r) => (
                    <td key={r.year} className="p-3 text-right">
                      {formatINR(r.grossProfit)} ({(r.grossMarginPct * 100).toFixed(1)}%)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3">Total OPEX (R&D + Team + SG&A)</td>
                  {model.annual.map((r) => <td key={r.year} className="p-3 text-right">{formatINR(r.opex)}</td>)}
                </tr>
                <tr>
                  <td className="p-3 font-semibold">EBITDA</td>
                  {model.annual.map((r) => (
                    <td key={r.year} className={`p-3 text-right font-semibold ${r.ebitda < 0 ? 'text-[var(--hub-amber)]' : 'text-[var(--hub-accent)]'}`}>
                      {formatINR(r.ebitda)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Net Profit (PAT)</td>
                  {model.annual.map((r) => <td key={r.year} className="p-3 text-right font-semibold">{formatINR(r.pat)}</td>)}
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Ending Cash Balance</td>
                  {model.annual.map((r) => (
                    <td key={r.year} className={`p-3 text-right font-semibold ${r.endingCash < 0 ? 'text-[var(--hub-amber)]' : ''}`}>
                      {formatINR(r.endingCash)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3">Balance Sheet Check (Diff)</td>
                  {model.annual.map((r) => <td key={r.year} className="p-3 text-right font-mono">₹{r.balanceSheetDiff}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: ASSUMPTIONS EDITOR */}
      {subView === 'assumptions' && (
        <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--hub-ink)]">Editable Financial & Operational Assumptions</h3>
            <button
              type="button"
              onClick={resetAssumptions}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] border border-[var(--hub-line)] text-xs text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Defaults
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {(
              [
                ['asp100W', '100W Target ASP (INR)'],
                ['asp300W', '300W Target ASP (INR)'],
                ['asp500W', '500W Target ASP (INR)'],
                ['asp1000W', '1kW Target ASP (INR)'],
                ['founderInitialCapital', 'Founder Seed Capital (INR)'],
                ['founderMonthlySalary', 'Founder Monthly Salary (INR)'],
                ['openingVerifiedCash', 'Verified Opening Bank Cash (INR)'],
                ['institutionalDsoDays', 'Institutional DSO (Days)'],
                ['inventoryHoldingDays', 'Inventory Buffer (Days)'],
              ] as Array<[keyof CfoAssumptions, string]>
            ).map(([key, label]) => (
              <label key={key} className="space-y-1 block">
                <span className="font-mono text-[11px] text-[var(--hub-muted)]">{label}</span>
                <input
                  type="number"
                  value={Number(assumptions[key])}
                  onChange={(e) => updateAssumptions({ [key]: Number(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-[7px] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)] font-mono"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: UNIT ECONOMICS */}
      {subView === 'unit' && (
        <div className="overflow-x-auto rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)]">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[var(--hub-line)] bg-[var(--hub-surface-2)] font-mono text-[11px] uppercase text-[var(--hub-muted)]">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">TRL</th>
                <th className="p-3 text-right">ASP</th>
                <th className="p-3 text-right">Unit COGS</th>
                <th className="p-3 text-right">GM %</th>
                <th className="p-3 text-right">Wind / CF</th>
                <th className="p-3 text-right">Est. AEP</th>
                <th className="p-3 text-right">LCOE</th>
                <th className="p-3 text-right">Payback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hub-line)] tabular-nums">
              {model.products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-semibold">{p.name}</td>
                  <td className="p-3 text-[var(--hub-muted)]">{p.trlStatus}</td>
                  <td className="p-3 text-right">{formatINR(p.asp)}</td>
                  <td className="p-3 text-right">{formatINR(p.totalUnitCogs)}</td>
                  <td className="p-3 text-right font-semibold">{(p.grossMarginPct * 100).toFixed(1)}%</td>
                  <td className="p-3 text-right">{p.siteMeanWindMs} m/s · {(p.capacityFactorPct * 100).toFixed(0)}%</td>
                  <td className="p-3 text-right">{p.aepKwhYr} kWh/yr</td>
                  <td className="p-3 text-right">₹{p.lcoeInrKwh}/kWh</td>
                  <td className="p-3 text-right">{p.paybackYears} yrs</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 4: 12-MONTH CASH FLOW */}
      {subView === 'cash12' && (
        <div className="overflow-x-auto rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)]">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[var(--hub-line)] bg-[var(--hub-surface-2)] font-mono text-[11px] uppercase text-[var(--hub-muted)]">
              <tr>
                <th className="p-3">Month</th>
                <th className="p-3 text-right">Units</th>
                <th className="p-3 text-right">Opening Cash</th>
                <th className="p-3 text-right">Inflows</th>
                <th className="p-3 text-right">Outflows</th>
                <th className="p-3 text-right">Closing Cash</th>
                <th className="p-3 text-center">Runway Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hub-line)] tabular-nums">
              {model.monthly.map((m) => (
                <tr key={m.month}>
                  <td className="p-3 font-mono font-semibold">{m.month}</td>
                  <td className="p-3 text-right">{m.unitsSold}</td>
                  <td className="p-3 text-right">{formatINR(m.openingCash)}</td>
                  <td className="p-3 text-right text-[var(--hub-accent)]">{formatINR(m.cashInflows)}</td>
                  <td className="p-3 text-right">{formatINR(m.cashOutflows)}</td>
                  <td className={`p-3 text-right font-semibold ${m.closingCash < 0 ? 'text-[var(--hub-amber)]' : ''}`}>
                    {formatINR(m.closingCash)}
                  </td>
                  <td className="p-3 text-center font-mono text-[11px]">{m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 5: FUNDING TRACKER */}
      {subView === 'funding' && (
        <div className="overflow-x-auto rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)]">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[var(--hub-line)] bg-[var(--hub-surface-2)] font-mono text-[11px] uppercase text-[var(--hub-muted)]">
              <tr>
                <th className="p-3">Source / Scheme</th>
                <th className="p-3">Type</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Requested</th>
                <th className="p-3 text-right">Approved</th>
                <th className="p-3">Eligibility & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hub-line)] tabular-nums">
              {FUNDING_PIPELINE.map((f) => (
                <tr key={f.id}>
                  <td className="p-3 font-semibold">{f.source}</td>
                  <td className="p-3">{f.type}</td>
                  <td className="p-3">
                    <Badge variant={f.status === 'Approved' ? 'emerald' : 'amber'}>{f.status}</Badge>
                  </td>
                  <td className="p-3 text-right">{formatINR(f.requested)}</td>
                  <td className="p-3 text-right font-semibold">{formatINR(f.approved)}</td>
                  <td className="p-3 text-[var(--hub-muted)]">{f.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 6: ACTUAL VS BUDGET (LIVE DEXIE EXPENSES) */}
      {subView === 'actuals' && (
        <div className="rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--hub-ink)]">Live Actuals vs Y1 Budget (PAWAN SHAKTI)</h3>
              <p className="text-xs text-[var(--hub-muted)]">
                Pulled directly from your local Expense Manager (<code className="font-mono">db.expenses</code>) — {pawanExpenses.length} valid record(s).
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[11px] text-[var(--hub-muted)]">ACTUAL YTD SPENT</p>
              <p className="font-display text-lg font-bold text-[var(--hub-ink)] tabular-nums">{formatINR(actualSpentInr)}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-[8px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)]">
              <p className="font-mono text-[11px] text-[var(--hub-muted)]">Y1 Total OPEX + CAPEX Budget</p>
              <p className="mt-1 font-bold text-sm">{formatINR(y1.opex + y1.capex)}</p>
            </div>
            <div className="p-3 rounded-[8px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)]">
              <p className="font-mono text-[11px] text-[var(--hub-muted)]">Actual Recorded Spend</p>
              <p className="mt-1 font-bold text-sm">{formatINR(actualSpentInr)}</p>
            </div>
            <div className="p-3 rounded-[8px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)]">
              <p className="font-mono text-[11px] text-[var(--hub-muted)]">Remaining Y1 Budget</p>
              <p className="mt-1 font-bold text-sm">{formatINR(y1.opex + y1.capex - actualSpentInr)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
