import { ComputedSheetLine, SheetLineEntry } from '../types/ledger';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateMemoNo(dateStr: string, dsrName: string): string {
  const compactDate = dateStr.replace(/-/g, '').slice(2);
  const code = dsrName.trim().slice(0, 2) || 'DS';
  const rand = Math.floor(100 + Math.random() * 900);
  return `PRN-${compactDate}-${rand}-${code}`.replace(/[^a-zA-Z0-9\-\u0980-\u09FF]/g, '').slice(0, 28);
}

export function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.round(safe * 100) / 100);
}

export function formatBanglaDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function computeLine(entry: SheetLineEntry): ComputedSheetLine {
  const pcsPerCtn = Math.max(1, Math.floor(Number(entry.pcsPerCtn) || 1));
  const outCtn = Math.max(0, Number(entry.outCtn) || 0);
  const outPcs = Math.max(0, Number(entry.outPcs) || 0);
  const retCtn = Math.max(0, Number(entry.retCtn) || 0);
  const retPcs = Math.max(0, Number(entry.retPcs) || 0);
  const dmgPcs = Math.max(0, Number(entry.dmgPcs) || 0);
  const ratePerCtn = Math.max(0, Number(entry.ratePerCtn) || 0);

  const outTotalPcs = outCtn * pcsPerCtn + outPcs;
  const retTotalPcs = retCtn * pcsPerCtn + retPcs;
  const netTotalPcs = outTotalPcs - retTotalPcs - dmgPcs;

  const sign = netTotalPcs < 0 ? -1 : 1;
  const absNet = Math.abs(netTotalPcs);
  const netCtnPart = sign * Math.floor(absNet / pcsPerCtn);
  const netPcsPart = sign * (absNet % pcsPerCtn);

  const ratePerPc = Math.round((ratePerCtn / pcsPerCtn) * 10000) / 10000;
  const lineTotal = Math.round(netTotalPcs * ratePerPc * 100) / 100;

  const hasActivity = outTotalPcs > 0 || retTotalPcs > 0 || dmgPcs > 0;

  return {
    ...entry,
    pcsPerCtn,
    ratePerCtn,
    outCtn,
    outPcs,
    retCtn,
    retPcs,
    dmgPcs,
    outTotalPcs,
    retTotalPcs,
    netTotalPcs,
    netCtnPart,
    netPcsPart,
    ratePerPc,
    lineTotal,
    hasActivity,
  };
}

export function formatQtyDisplay(ctn: number, pcs: number, pcsPerCtn: number): string {
  const total = ctn * pcsPerCtn + pcs;
  if (total === 0) return '0';
  const sign = total < 0 ? '-' : '';
  const abs = Math.abs(total);
  const c = Math.floor(abs / pcsPerCtn);
  const p = abs % pcsPerCtn;
  if (c > 0 && p > 0) return `${sign}${c} কার্টুন ${p} পিস`;
  if (c > 0) return `${sign}${c} কার্টুন`;
  return `${sign}${p} পিস`;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/-+/g, '-');
  return (cleaned || `id-${Date.now()}`).slice(0, 120);
}
