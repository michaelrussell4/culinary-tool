export interface LoanParams {
  principal: number;
  annualRatePct: number;
  termYears: number;
  extraMonthly: number;
  lumpSumMonth1?: number;
}

export interface AmortizationRow {
  month: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  balance: number;
  cumulativeInterest: number;
}

export interface LoanComparisonResult {
  monthlyBasePayment: number;
  standardTotalInterest: number;
  standardMonths: number;
  acceleratedTotalInterest: number;
  acceleratedMonths: number;
  interestSaved: number;
  monthsSaved: number;
  standardSchedule: AmortizationRow[];
  acceleratedSchedule: AmortizationRow[];
}

function runAmortization(
  principal: number,
  monthlyRate: number,
  basePayment: number,
  extraMonthly: number,
  lumpSumMonth1: number,
  maxMonths: number
): AmortizationRow[] {
  const rows: AmortizationRow[] = [];
  let balance = principal;
  let cumulativeInterest = 0;

  for (let month = 1; month <= maxMonths && balance > 0.005; month++) {
    const interest = balance * monthlyRate;
    const extra = extraMonthly + (month === 1 ? lumpSumMonth1 : 0);
    let totalDue = basePayment + extra;
    if (totalDue >= balance + interest) {
      totalDue = balance + interest;
    }
    const principalTotal = totalDue - interest;
    const basePrincipal = Math.min(principalTotal, Math.max(0, basePayment - interest));
    const extraPaid = Math.max(0, principalTotal - basePrincipal);

    balance = Math.max(0, balance - principalTotal);
    cumulativeInterest += interest;

    rows.push({
      month,
      payment: totalDue,
      principalPaid: principalTotal,
      interestPaid: interest,
      extraPaid,
      balance,
      cumulativeInterest
    });
  }

  return rows;
}

export function calculateLoanComparison(p: LoanParams): LoanComparisonResult {
  const principal = Math.max(0, p.principal);
  const months = Math.max(1, Math.round(p.termYears * 12));
  const monthlyRate = Math.max(0, p.annualRatePct) / 100 / 12;

  let monthlyBasePayment = 0;
  if (principal > 0) {
    if (monthlyRate === 0) {
      monthlyBasePayment = principal / months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      monthlyBasePayment = (principal * (monthlyRate * factor)) / (factor - 1);
    }
  }

  const standardSchedule = runAmortization(principal, monthlyRate, monthlyBasePayment, 0, 0, months + 12);
  const acceleratedSchedule = runAmortization(
    principal,
    monthlyRate,
    monthlyBasePayment,
    Math.max(0, p.extraMonthly),
    Math.max(0, p.lumpSumMonth1 ?? 0),
    months + 12
  );

  const standardTotalInterest = standardSchedule.length
    ? standardSchedule[standardSchedule.length - 1].cumulativeInterest
    : 0;
  const acceleratedTotalInterest = acceleratedSchedule.length
    ? acceleratedSchedule[acceleratedSchedule.length - 1].cumulativeInterest
    : 0;

  return {
    monthlyBasePayment,
    standardTotalInterest,
    standardMonths: standardSchedule.length,
    acceleratedTotalInterest,
    acceleratedMonths: acceleratedSchedule.length,
    interestSaved: Math.max(0, standardTotalInterest - acceleratedTotalInterest),
    monthsSaved: Math.max(0, standardSchedule.length - acceleratedSchedule.length),
    standardSchedule,
    acceleratedSchedule
  };
}

export interface CompoundParams {
  initialPrincipal: number;
  monthlyContribution: number;
  annualReturnPct: number;
  years: number;
  compoundingPerYear: 1 | 4 | 12;
}

export interface CompoundYearRow {
  year: number;
  totalContributions: number;
  interestEarned: number;
  endingBalance: number;
}

export interface CompoundResult {
  endingBalance: number;
  totalContributions: number;
  totalInterest: number;
  yearlyRows: CompoundYearRow[];
}

export function calculateCompoundInterest(p: CompoundParams): CompoundResult {
  const years = Math.max(1, Math.round(p.years));
  const annualRate = Math.max(0, p.annualReturnPct) / 100;
  // Convert nominal rate compounded n times/year to effective monthly rate for clean monthly contributions
  const effectiveAnnual = Math.pow(1 + annualRate / p.compoundingPerYear, p.compoundingPerYear) - 1;
  const monthlyRate = Math.pow(1 + effectiveAnnual, 1 / 12) - 1;

  let balance = Math.max(0, p.initialPrincipal);
  let totalContributions = balance;
  const yearlyRows: CompoundYearRow[] = [];

  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      balance = balance * (1 + monthlyRate) + Math.max(0, p.monthlyContribution);
      totalContributions += Math.max(0, p.monthlyContribution);
    }
    yearlyRows.push({
      year: y,
      totalContributions,
      interestEarned: Math.max(0, balance - totalContributions),
      endingBalance: balance
    });
  }

  return {
    endingBalance: balance,
    totalContributions,
    totalInterest: Math.max(0, balance - totalContributions),
    yearlyRows
  };
}
