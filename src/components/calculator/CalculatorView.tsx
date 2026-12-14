import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calculator,
  Printer,
  Sun,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useBizCore } from '../../context/BizCoreContext';
import { CalculatorMode, CalculatorPreset } from '../../types/bizcore';
import { formatCurrency, formatDateByPreference } from '../../utils/formatting';
import { ConfirmModal } from '../ConfirmModal';
import {
  CalcReportColumn,
  CalcReportMetric,
  CalcReportRow,
  PrintableCalcReportModal,
} from './PrintableCalcReportModal';

interface RoiMonthRow {
  month: number;
  revenue: number;
  cost: number;
  cumulativeNet: number;
}

interface LoanRow {
  month: number;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

interface SolarYearRow {
  year: number;
  annualBillWithoutSolar: number;
  annualSavings: number;
  cumulativeSavings: number;
  netPosition: number;
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export const CalculatorView: React.FC = () => {
  const {
    settings,
    calculatorPresets,
    saveCalculatorPreset,
    deleteCalculatorPreset,
    isSaving,
  } = useBizCore();

  const [mode, setMode] = useState<CalculatorMode>('roi');

  // Mode A: Business ROI inputs
  const [roiInitial, setRoiInitial] = useState<string>('4500');
  const [roiMonthlyCost, setRoiMonthlyCost] = useState<string>('220');
  const [roiMonthlyRevenue, setRoiMonthlyRevenue] = useState<string>('1350');
  const [roiMonths, setRoiMonths] = useState<string>('12');

  // Mode B: Loan / Equipment EMI inputs
  const [loanPrincipal, setLoanPrincipal] = useState<string>('18000');
  const [loanAnnualRate, setLoanAnnualRate] = useState<string>('7.5');
  const [loanTenureValue, setLoanTenureValue] = useState<string>('36');
  const [loanTenureUnit, setLoanTenureUnit] = useState<'months' | 'years'>('months');

  // Mode C: 10-Year Solar / Energy Savings inputs
  const [solarMonthlyBill, setSolarMonthlyBill] = useState<string>('420');
  const [solarSystemCost, setSolarSystemCost] = useState<string>('16500');
  const [solarOffsetPct, setSolarOffsetPct] = useState<string>('85');
  const [solarInflationPct, setSolarInflationPct] = useState<string>('4.5');

  // Scenario save & report state
  const [presetName, setPresetName] = useState('');
  const [preparedFor, setPreparedFor] = useState('');
  const [activePresetTitle, setActivePresetTitle] = useState('Custom Estimate');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CalculatorPreset | null>(null);

  // Calculations
  const roiResults = useMemo(() => {
    const initial = Math.max(0, Number(roiInitial) || 0);
    const mCost = Math.max(0, Number(roiMonthlyCost) || 0);
    const mRev = Math.max(0, Number(roiMonthlyRevenue) || 0);
    const months = Math.min(120, Math.max(1, Math.round(Number(roiMonths) || 12)));

    const totalRevenue = roundMoney(mRev * months);
    const totalCost = roundMoney(initial + mCost * months);
    const netProfit = roundMoney(totalRevenue - totalCost);
    const roiPercent = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;
    const monthlyNet = mRev - mCost;
    const paybackMonths = monthlyNet > 0 ? initial / monthlyNet : null;

    const schedule: RoiMonthRow[] = [];
    let cumulativeNet = -initial;
    for (let m = 1; m <= months; m += 1) {
      cumulativeNet = roundMoney(cumulativeNet + (mRev - mCost));
      schedule.push({
        month: m,
        revenue: mRev,
        cost: mCost,
        cumulativeNet,
      });
    }

    return {
      initial,
      mCost,
      mRev,
      months,
      totalRevenue,
      totalCost,
      netProfit,
      roiPercent,
      monthlyNet,
      paybackMonths,
      schedule,
    };
  }, [roiInitial, roiMonthlyCost, roiMonths, roiMonthlyRevenue]);

  const loanResults = useMemo(() => {
    const principal = Math.max(0, Number(loanPrincipal) || 0);
    const annualRate = Math.max(0, Number(loanAnnualRate) || 0);
    const rawTenure = Math.max(1, Math.round(Number(loanTenureValue) || 1));
    const totalMonths = Math.min(
      360,
      loanTenureUnit === 'years' ? rawTenure * 12 : rawTenure
    );
    const monthlyRate = annualRate / 12 / 100;

    let emi = 0;
    if (principal > 0) {
      if (monthlyRate === 0) {
        emi = principal / totalMonths;
      } else {
        const factor = Math.pow(1 + monthlyRate, totalMonths);
        emi = (principal * monthlyRate * factor) / (factor - 1);
      }
    }

    const schedule: LoanRow[] = [];
    let balance = principal;
    let totalInterest = 0;
    let totalPayment = 0;

    for (let m = 1; m <= totalMonths; m += 1) {
      const interest = balance * monthlyRate;
      let principalPaid = emi - interest;
      let actualPayment = emi;
      if (m === totalMonths || principalPaid > balance) {
        principalPaid = balance;
        actualPayment = principalPaid + interest;
      }
      balance = Math.max(0, balance - principalPaid);
      totalInterest += interest;
      totalPayment += actualPayment;

      schedule.push({
        month: m,
        payment: roundMoney(actualPayment),
        principal: roundMoney(principalPaid),
        interest: roundMoney(interest),
        balance: roundMoney(balance),
      });
    }

    return {
      principal,
      annualRate,
      totalMonths,
      emi: roundMoney(emi),
      totalInterest: roundMoney(totalInterest),
      totalPayment: roundMoney(totalPayment),
      schedule,
    };
  }, [loanAnnualRate, loanPrincipal, loanTenureUnit, loanTenureValue]);

  const solarResults = useMemo(() => {
    const monthlyBill = Math.max(0, Number(solarMonthlyBill) || 0);
    const systemCost = Math.max(0, Number(solarSystemCost) || 0);
    const offsetPct = Math.min(100, Math.max(0, Number(solarOffsetPct) || 0));
    const inflationPct = Math.max(0, Number(solarInflationPct) || 0);

    const schedule: SolarYearRow[] = [];
    let cumulativeSavings = 0;
    let paybackYear: number | null = null;

    for (let y = 1; y <= 10; y += 1) {
      const inflationFactor = Math.pow(1 + inflationPct / 100, y - 1);
      const annualBillWithoutSolar = roundMoney(monthlyBill * 12 * inflationFactor);
      const annualSavings = roundMoney(annualBillWithoutSolar * (offsetPct / 100));
      const prevCum = cumulativeSavings;
      cumulativeSavings = roundMoney(cumulativeSavings + annualSavings);
      const netPosition = roundMoney(cumulativeSavings - systemCost);

      if (paybackYear === null && cumulativeSavings >= systemCost && annualSavings > 0) {
        const remainingAtStart = Math.max(0, systemCost - prevCum);
        paybackYear = roundMoney((y - 1) + remainingAtStart / annualSavings);
      }

      schedule.push({
        year: y,
        annualBillWithoutSolar,
        annualSavings,
        cumulativeSavings,
        netPosition,
      });
    }

    const totalTenYearSavings = cumulativeSavings;
    const tenYearNetGain = roundMoney(totalTenYearSavings - systemCost);
    const roiPercent = systemCost > 0 ? (tenYearNetGain / systemCost) * 100 : 0;

    return {
      monthlyBill,
      systemCost,
      offsetPct,
      inflationPct,
      yearOneSavings: schedule[0]?.annualSavings ?? 0,
      totalTenYearSavings,
      tenYearNetGain,
      roiPercent,
      paybackYear,
      schedule,
    };
  }, [solarInflationPct, solarMonthlyBill, solarOffsetPct, solarSystemCost]);

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = presetName.trim();
    if (!cleanName) return;

    const inputs: Record<string, number | string> =
      mode === 'roi'
        ? {
            initialInvestment: roiResults.initial,
            monthlyCost: roiResults.mCost,
            monthlyRevenue: roiResults.mRev,
            months: roiResults.months,
          }
        : mode === 'loan'
          ? {
              principal: loanResults.principal,
              annualRate: loanResults.annualRate,
              tenureValue: Number(loanTenureValue) || 36,
              tenureUnit: loanTenureUnit,
            }
          : {
              monthlyBill: solarResults.monthlyBill,
              systemCost: solarResults.systemCost,
              offsetPercent: solarResults.offsetPct,
              tariffInflationPercent: solarResults.inflationPct,
            };

    const saved = await saveCalculatorPreset({
      presetName: cleanName,
      mode,
      inputs,
    });
    if (saved) {
      setActivePresetTitle(saved.presetName);
      setPresetName('');
    }
  };

  const handleLoadPreset = (preset: CalculatorPreset) => {
    setMode(preset.mode);
    setActivePresetTitle(preset.presetName);
    setHoverIndex(null);

    if (preset.mode === 'roi') {
      setRoiInitial(String(preset.inputs.initialInvestment ?? 0));
      setRoiMonthlyCost(String(preset.inputs.monthlyCost ?? 0));
      setRoiMonthlyRevenue(String(preset.inputs.monthlyRevenue ?? 0));
      setRoiMonths(String(preset.inputs.months ?? 12));
    } else if (preset.mode === 'loan') {
      setLoanPrincipal(String(preset.inputs.principal ?? 0));
      setLoanAnnualRate(String(preset.inputs.annualRate ?? 0));
      setLoanTenureValue(String(preset.inputs.tenureValue ?? 12));
      setLoanTenureUnit(preset.inputs.tenureUnit === 'years' ? 'years' : 'months');
    } else {
      setSolarMonthlyBill(String(preset.inputs.monthlyBill ?? 0));
      setSolarSystemCost(String(preset.inputs.systemCost ?? 0));
      setSolarOffsetPct(String(preset.inputs.offsetPercent ?? 80));
      setSolarInflationPct(String(preset.inputs.tariffInflationPercent ?? 4));
    }
  };

  // Interactive SVG Chart Renderer (shared for live view & PDF print)
  const renderSvgChart = (forPrint = false) => {
    const width = 680;
    const height = 220;
    const padLeft = 64;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 32;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (mode === 'roi') {
      const pts = [
        { label: 'M0', value: -roiResults.initial },
        ...roiResults.schedule.map((r) => ({ label: `M${r.month}`, value: r.cumulativeNet })),
      ];
      const values = pts.map((p) => p.value);
      const minV = Math.min(0, ...values);
      const maxV = Math.max(1, ...values);
      const span = maxV - minV || 1;
      const toX = (i: number) =>
        padLeft + (pts.length > 1 ? (i / (pts.length - 1)) * plotW : plotW / 2);
      const toY = (v: number) => padTop + plotH - ((v - minV) / span) * plotH;
      const zeroY = toY(0);
      const linePath = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.value).toFixed(1)}`)
        .join(' ');
      const activePoint =
        !forPrint && hoverIndex !== null && pts[hoverIndex] ? pts[hoverIndex] : null;

      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Cumulative Cashflow &amp; Break-Even Trajectory
            </span>
            {activePoint ? (
              <span className="tabular-nums font-mono font-semibold text-slate-900 dark:text-slate-100">
                {activePoint.label}: {formatCurrency(activePoint.value, settings.currency)}
              </span>
            ) : (
              <span className="tabular-nums font-mono">
                End Net: {formatCurrency(roiResults.netProfit, settings.currency)}
              </span>
            )}
          </div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full overflow-visible"
            onMouseLeave={() => setHoverIndex(null)}
          >
            {/* Zero break-even line */}
            <line
              x1={padLeft}
              y1={zeroY}
              x2={width - padRight}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeDasharray="4 4"
            />
            <text
              x={padLeft - 8}
              y={zeroY + 4}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              0
            </text>
            <text
              x={padLeft - 8}
              y={padTop + 6}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              {formatCurrency(maxV, settings.currency)}
            </text>
            <text
              x={padLeft - 8}
              y={height - padBottom}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              {formatCurrency(minV, settings.currency)}
            </text>

            <path
              d={linePath}
              fill="none"
              stroke={forPrint ? '#0f172a' : 'var(--brand-accent)'}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {pts.map((p, i) => {
              const cx = toX(i);
              const cy = toY(p.value);
              const isHovered = !forPrint && hoverIndex === i;
              return (
                <g key={p.label}>
                  {(pts.length <= 24 || i === pts.length - 1 || isHovered) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5 : 3}
                      fill={
                        p.value >= 0
                          ? forPrint
                            ? '#059669'
                            : 'var(--brand-accent)'
                          : '#dc2626'
                      }
                    />
                  )}
                  {!forPrint && (
                    <rect
                      x={cx - plotW / Math.max(pts.length * 2, 12)}
                      y={padTop}
                      width={plotW / Math.max(pts.length, 6)}
                      height={plotH}
                      fill="transparent"
                      onMouseEnter={() => setHoverIndex(i)}
                    />
                  )}
                </g>
              );
            })}

            <text
              x={padLeft}
              y={height - 8}
              className="fill-slate-400 font-mono text-[10px]"
            >
              Start
            </text>
            <text
              x={width - padRight}
              y={height - 8}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              Month {roiResults.months}
            </text>
          </svg>
        </div>
      );
    }

    if (mode === 'loan') {
      const sch = loanResults.schedule;
      const step = Math.max(1, Math.ceil(sch.length / 24));
      const sampled = sch.filter((_, idx) => idx % step === 0 || idx === sch.length - 1);
      const maxBal = Math.max(1, loanResults.principal);
      const toX = (i: number) =>
        padLeft + (sampled.length > 1 ? (i / (sampled.length - 1)) * plotW : plotW / 2);
      const toY = (v: number) => padTop + plotH - (v / maxBal) * plotH;
      const linePath = sampled
        .map((r, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(r.balance).toFixed(1)}`)
        .join(' ');
      const activeRow =
        !forPrint && hoverIndex !== null && sampled[hoverIndex] ? sampled[hoverIndex] : null;

      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Remaining Principal Paydown Curve
            </span>
            {activeRow ? (
              <span className="tabular-nums font-mono font-semibold text-slate-900 dark:text-slate-100">
                Month {activeRow.month}: Balance {formatCurrency(activeRow.balance, settings.currency)}
              </span>
            ) : (
              <span className="tabular-nums font-mono">
                Interest Ratio:{' '}
                {loanResults.totalPayment > 0
                  ? `${((loanResults.totalInterest / loanResults.totalPayment) * 100).toFixed(1)}%`
                  : '0.0%'}
              </span>
            )}
          </div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full overflow-visible"
            onMouseLeave={() => setHoverIndex(null)}
          >
            <line
              x1={padLeft}
              y1={padTop + plotH}
              x2={width - padRight}
              y2={padTop + plotH}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
            />
            <text
              x={padLeft - 8}
              y={padTop + 6}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              {formatCurrency(maxBal, settings.currency)}
            </text>
            <text
              x={padLeft - 8}
              y={padTop + plotH}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              0
            </text>

            <path
              d={linePath}
              fill="none"
              stroke={forPrint ? '#0f172a' : 'var(--brand-accent)'}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {sampled.map((r, i) => {
              const cx = toX(i);
              const cy = toY(r.balance);
              const isHovered = !forPrint && hoverIndex === i;
              return (
                <g key={r.month}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 5 : 2.8}
                    fill={forPrint ? '#0f172a' : 'var(--brand-accent)'}
                  />
                  {!forPrint && (
                    <rect
                      x={cx - plotW / Math.max(sampled.length * 2, 12)}
                      y={padTop}
                      width={plotW / Math.max(sampled.length, 6)}
                      height={plotH}
                      fill="transparent"
                      onMouseEnter={() => setHoverIndex(i)}
                    />
                  )}
                </g>
              );
            })}

            <text
              x={padLeft}
              y={height - 8}
              className="fill-slate-400 font-mono text-[10px]"
            >
              Month 1
            </text>
            <text
              x={width - padRight}
              y={height - 8}
              textAnchor="end"
              className="fill-slate-400 font-mono text-[10px]"
            >
              Month {loanResults.totalMonths}
            </text>
          </svg>
        </div>
      );
    }

    // Mode C: Solar 10-Year Bar + System Cost Threshold Line
    const sch = solarResults.schedule;
    const maxV = Math.max(1, solarResults.totalTenYearSavings, solarResults.systemCost);
    const barGap = 8;
    const barW = Math.max(14, (plotW - barGap * (sch.length - 1)) / sch.length);
    const toY = (v: number) => padTop + plotH - (v / maxV) * plotH;
    const costY = toY(solarResults.systemCost);
    const hoveredSolar =
      !forPrint && hoverIndex !== null && sch[hoverIndex] ? sch[hoverIndex] : null;

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            10-Year Cumulative Energy Savings vs. System Cost
          </span>
          {hoveredSolar ? (
            <span className="tabular-nums font-mono font-semibold text-slate-900 dark:text-slate-100">
              Year {hoveredSolar.year}:{' '}
              {formatCurrency(hoveredSolar.cumulativeSavings, settings.currency)} saved
            </span>
          ) : (
            <span className="tabular-nums font-mono">
              System Cost: {formatCurrency(solarResults.systemCost, settings.currency)}
            </span>
          )}
        </div>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full overflow-visible"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <text
            x={padLeft - 8}
            y={padTop + 6}
            textAnchor="end"
            className="fill-slate-400 font-mono text-[10px]"
          >
            {formatCurrency(maxV, settings.currency)}
          </text>
          <text
            x={padLeft - 8}
            y={padTop + plotH}
            textAnchor="end"
            className="fill-slate-400 font-mono text-[10px]"
          >
            0
          </text>

          {sch.map((row, i) => {
            const x = padLeft + i * (barW + barGap);
            const y = toY(row.cumulativeSavings);
            const h = Math.max(2, padTop + plotH - y);
            const paidBack = row.cumulativeSavings >= solarResults.systemCost;
            const isHovered = !forPrint && hoverIndex === i;

            return (
              <g key={row.year} onMouseEnter={() => !forPrint && setHoverIndex(i)}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="4"
                  fill={
                    paidBack
                      ? forPrint
                        ? '#059669'
                        : 'var(--brand-accent)'
                      : forPrint
                        ? '#94a3b8'
                        : '#64748b'
                  }
                  opacity={isHovered ? 1 : 0.86}
                />
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  Y{row.year}
                </text>
              </g>
            );
          })}

          {/* System Cost Break-Even Line */}
          <line
            x1={padLeft}
            y1={costY}
            x2={width - padRight}
            y2={costY}
            stroke="#dc2626"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        </svg>
      </div>
    );
  };

  // Report Payload Builder for Print/PDF
  const reportData = useMemo((): {
    assumptions: Array<{ label: string; value: string }>;
    metrics: CalcReportMetric[];
    columns: CalcReportColumn[];
    rows: CalcReportRow[];
  } => {
    if (mode === 'roi') {
      return {
        assumptions: [
          {
            label: 'Initial Investment',
            value: formatCurrency(roiResults.initial, settings.currency),
          },
          {
            label: 'Monthly Operating Cost',
            value: formatCurrency(roiResults.mCost, settings.currency),
          },
          {
            label: 'Monthly Gross Revenue',
            value: formatCurrency(roiResults.mRev, settings.currency),
          },
          { label: 'Horizon', value: `${roiResults.months} months` },
        ],
        metrics: [
          {
            label: 'Net Profit',
            value: formatCurrency(roiResults.netProfit, settings.currency),
          },
          { label: 'Net ROI %', value: `${roiResults.roiPercent.toFixed(1)}%` },
          {
            label: 'Total Revenue',
            value: formatCurrency(roiResults.totalRevenue, settings.currency),
          },
          {
            label: 'Payback Period',
            value:
              roiResults.paybackMonths !== null
                ? `${roiResults.paybackMonths.toFixed(1)} mo`
                : 'No payback',
          },
        ],
        columns: [
          { key: 'month', label: 'Month' },
          { key: 'revenue', label: 'Revenue', align: 'right' },
          { key: 'cost', label: 'Operating Cost', align: 'right' },
          { key: 'cumulativeNet', label: 'Cumulative Net Cashflow', align: 'right' },
        ],
        rows: roiResults.schedule.map((r) => ({
          month: `Month ${r.month}`,
          revenue: formatCurrency(r.revenue, settings.currency),
          cost: formatCurrency(r.cost, settings.currency),
          cumulativeNet: formatCurrency(r.cumulativeNet, settings.currency),
        })),
      };
    }

    if (mode === 'loan') {
      return {
        assumptions: [
          {
            label: 'Loan Principal',
            value: formatCurrency(loanResults.principal, settings.currency),
          },
          { label: 'Annual Interest Rate', value: `${loanResults.annualRate.toFixed(2)}%` },
          { label: 'Tenure', value: `${loanResults.totalMonths} months` },
          { label: 'Compounding', value: 'Monthly' },
        ],
        metrics: [
          {
            label: 'Monthly EMI',
            value: formatCurrency(loanResults.emi, settings.currency),
          },
          {
            label: 'Total Interest',
            value: formatCurrency(loanResults.totalInterest, settings.currency),
          },
          {
            label: 'Total Repayment',
            value: formatCurrency(loanResults.totalPayment, settings.currency),
          },
          {
            label: 'Principal Share',
            value:
              loanResults.totalPayment > 0
                ? `${((loanResults.principal / loanResults.totalPayment) * 100).toFixed(1)}%`
                : '0.0%',
          },
        ],
        columns: [
          { key: 'month', label: 'Month' },
          { key: 'payment', label: 'EMI Payment', align: 'right' },
          { key: 'principal', label: 'Principal', align: 'right' },
          { key: 'interest', label: 'Interest', align: 'right' },
          { key: 'balance', label: 'Remaining Balance', align: 'right' },
        ],
        rows: loanResults.schedule.map((r) => ({
          month: `#${r.month}`,
          payment: formatCurrency(r.payment, settings.currency),
          principal: formatCurrency(r.principal, settings.currency),
          interest: formatCurrency(r.interest, settings.currency),
          balance: formatCurrency(r.balance, settings.currency),
        })),
      };
    }

    return {
      assumptions: [
        {
          label: 'Monthly Utility Bill',
          value: formatCurrency(solarResults.monthlyBill, settings.currency),
        },
        {
          label: 'System Cost',
          value: formatCurrency(solarResults.systemCost, settings.currency),
        },
        { label: 'Solar Offset', value: `${solarResults.offsetPct.toFixed(0)}%` },
        { label: 'Annual Tariff Escalation', value: `${solarResults.inflationPct.toFixed(1)}%` },
      ],
      metrics: [
        {
          label: '10-Year Total Savings',
          value: formatCurrency(solarResults.totalTenYearSavings, settings.currency),
        },
        {
          label: '10-Year Net Gain',
          value: formatCurrency(solarResults.tenYearNetGain, settings.currency),
        },
        { label: '10-Year ROI', value: `${solarResults.roiPercent.toFixed(1)}%` },
        {
          label: 'Estimated Payback',
          value:
            solarResults.paybackYear !== null
              ? `Year ${solarResults.paybackYear.toFixed(1)}`
              : '> 10 years',
        },
      ],
      columns: [
        { key: 'year', label: 'Year' },
        { key: 'bill', label: 'Projected Utility Bill', align: 'right' },
        { key: 'savings', label: 'Annual Savings', align: 'right' },
        { key: 'cumulative', label: 'Cumulative Savings', align: 'right' },
        { key: 'net', label: 'Net Position', align: 'right' },
      ],
      rows: solarResults.schedule.map((r) => ({
        year: `Year ${r.year}`,
        bill: formatCurrency(r.annualBillWithoutSolar, settings.currency),
        savings: formatCurrency(r.annualSavings, settings.currency),
        cumulative: formatCurrency(r.cumulativeSavings, settings.currency),
        net: formatCurrency(r.netPosition, settings.currency),
      })),
    };
  }, [loanResults, mode, roiResults, settings.currency, solarResults]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            ROI, Loan &amp; Energy Savings Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Interactive client financial modeling with saved scenarios and branded PDF report export.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--brand-accent)',
            color: 'var(--brand-accent-contrast)',
          }}
        >
          <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Export Branded PDF Report</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setMode('roi');
            setHoverIndex(null);
          }}
          className={`focus-accent flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            mode === 'roi'
              ? 'text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          style={
            mode === 'roi'
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }
              : undefined
          }
        >
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          <span>Business / Marketing ROI</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('loan');
            setHoverIndex(null);
          }}
          className={`focus-accent flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            mode === 'loan'
              ? 'text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          style={
            mode === 'loan'
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }
              : undefined
          }
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          <span>Loan / Equipment EMI</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('solar');
            setHoverIndex(null);
          }}
          className={`focus-accent flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            mode === 'solar'
              ? 'text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          style={
            mode === 'solar'
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }
              : undefined
          }
        >
          <Sun className="h-4 w-4" aria-hidden="true" />
          <span>10-Year Solar / Energy Savings</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Inputs & Saved Scenarios */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Model Parameters ({settings.currency})
            </h2>

            {mode === 'roi' && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Initial Investment ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={roiInitial}
                    onChange={(e) => setRoiInitial(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Monthly Operating Cost ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={roiMonthlyCost}
                    onChange={(e) => setRoiMonthlyCost(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Monthly Gross Revenue / Value ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="25"
                    value={roiMonthlyRevenue}
                    onChange={(e) => setRoiMonthlyRevenue(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Timeframe (Months)
                    </label>
                    <span className="tabular-nums font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {roiResults.months} mo
                    </span>
                  </div>
                  <input
                    type="range"
                    min="3"
                    max="60"
                    value={roiResults.months}
                    onChange={(e) => setRoiMonths(e.target.value)}
                    className="mt-2 w-full accent-slate-900 dark:accent-slate-100"
                  />
                </div>
              </div>
            )}

            {mode === 'loan' && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Loan Principal ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={loanPrincipal}
                    onChange={(e) => setLoanPrincipal(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Annual Interest Rate (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    step="0.1"
                    value={loanAnnualRate}
                    onChange={(e) => setLoanAnnualRate(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Loan Tenure
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      max="360"
                      value={loanTenureValue}
                      onChange={(e) => setLoanTenureValue(e.target.value)}
                      className="tabular-nums focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <select
                      value={loanTenureUnit}
                      onChange={(e) =>
                        setLoanTenureUnit(e.target.value === 'years' ? 'years' : 'months')
                      }
                      className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="months">Months</option>
                      <option value="years">Years</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {mode === 'solar' && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Current Monthly Electricity Bill ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={solarMonthlyBill}
                    onChange={(e) => setSolarMonthlyBill(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Turnkey System Cost ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={solarSystemCost}
                    onChange={(e) => setSolarSystemCost(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Solar Bill Offset (%)
                    </label>
                    <span className="tabular-nums font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {solarResults.offsetPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={solarResults.offsetPct}
                    onChange={(e) => setSolarOffsetPct(e.target.value)}
                    className="mt-2 w-full accent-slate-900 dark:accent-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Annual Utility Tariff Escalation (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={solarInflationPct}
                    onChange={(e) => setSolarInflationPct(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {/* Client Label & Save Scenario */}
            <form
              onSubmit={handleSavePreset}
              className="mt-6 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Client Name (for PDF report header)
                </label>
                <input
                  type="text"
                  value={preparedFor}
                  onChange={(e) => setPreparedFor(e.target.value)}
                  placeholder="Optional client or company..."
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Scenario name to save..."
                  className="focus-accent min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isSaving || !presetName.trim()}
                  className="focus-accent flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save</span>
                </button>
              </div>
            </form>
          </section>

          {/* Saved Scenarios List */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Scenarios ({calculatorPresets.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Stored locally in IndexedDB. Click to load inputs.
            </p>

            {calculatorPresets.length > 0 ? (
              <div className="mt-3 space-y-2">
                {calculatorPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className="focus-accent min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {preset.presetName}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.mode.toUpperCase()} ·{' '}
                        {formatDateByPreference(preset.createdAt, settings.dateFormat)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(preset)}
                      aria-label={`Delete scenario ${preset.presetName}`}
                      className="focus-accent rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No saved scenarios yet. Enter a name above to bookmark this model.
              </p>
            )}
          </section>
        </div>

        {/* Right: Live KPIs, SVG Chart & Breakdown Table */}
        <div className="space-y-6 lg:col-span-8">
          {/* 4-Card KPI Output */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {reportData.metrics.map((m, idx) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{m.label}</p>
                <p
                  className={`tabular-nums mt-2 font-display text-xl font-bold ${
                    idx === 0
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive SVG Chart Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {renderSvgChart(false)}
          </section>

          {/* Amortization / Projection Schedule Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {mode === 'loan'
                  ? `Amortization Schedule (${loanResults.totalMonths} Payments)`
                  : mode === 'solar'
                    ? '10-Year Savings Forecast Table'
                    : `Monthly Cashflow Breakdown (${roiResults.months} Months)`}
              </h3>
              <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {reportData.rows.length} period(s)
              </span>
            </div>

            <div className="max-h-96 overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950">
                  <tr className="border-b border-slate-200 font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    {reportData.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-2.5 ${col.align === 'right' ? 'text-right' : ''}`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {reportData.rows.map((row, idx) => (
                    <tr
                      key={idx}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      {reportData.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`tabular-nums px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300 ${
                            col.align === 'right' ? 'text-right' : 'font-semibold text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {row[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* Printable Financial Report Modal */}
      <PrintableCalcReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        settings={settings}
        reportTitle={activePresetTitle}
        mode={mode}
        preparedFor={preparedFor}
        assumptions={reportData.assumptions}
        metrics={reportData.metrics}
        columns={reportData.columns}
        rows={reportData.rows}
        chartSnapshot={renderSvgChart(true)}
      />

      {/* Delete Scenario Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.presetName ?? 'Scenario'}"?`}
        description="This permanently removes the saved financial scenario from IndexedDB."
        confirmLabel="Delete Scenario"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteCalculatorPreset(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
