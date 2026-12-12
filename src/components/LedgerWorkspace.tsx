import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FilePlus2,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Unlock,
} from 'lucide-react';
import { OWNER_ADMIN_EMAIL, PRODUCT_CATEGORIES } from '../data/defaultCatalog';
import { formatMoney, formatQtyDisplay } from '../lib/formatters';
import { ComputedSheetLine, DsrProfile, DsrSheetRecord, SheetLineEntry } from '../types/ledger';

interface LedgerWorkspaceProps {
  sheet: DsrSheetRecord;
  dsrs: DsrProfile[];
  lines: ComputedSheetLine[];
  saving: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  syncTpOnSave: boolean;
  onToggleSyncTpOnSave: (val: boolean) => void;
  onUpdateSheetMeta: (patch: Partial<DsrSheetRecord>) => void;
  onSelectDsr: (dsrId: string) => void;
  onUpdateLine: (productId: string, patch: Partial<SheetLineEntry>) => void;
  onAddQuickCustomLine: (name: string, pcsPerCtn: number, tpRate: number) => void;
  onSaveSheet: () => void;
  onFinalizeSheet: () => void;
  onUnlockSheet: () => void;
  onNewSheet: () => void;
  onResetQuantities: () => void;
  onOpenPrintPreview: () => void;
}

export const LedgerWorkspace: React.FC<LedgerWorkspaceProps> = ({
  sheet,
  dsrs,
  lines,
  saving,
  isSignedIn,
  isAdmin,
  syncTpOnSave,
  onToggleSyncTpOnSave,
  onUpdateSheetMeta,
  onSelectDsr,
  onUpdateLine,
  onAddQuickCustomLine,
  onSaveSheet,
  onFinalizeSheet,
  onUnlockSheet,
  onNewSheet,
  onResetQuantities,
  onOpenPrintPreview,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [onlyDispatched, setOnlyDispatched] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPcs, setQuickPcs] = useState('24');
  const [quickRate, setQuickRate] = useState('0');
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const isLocked = sheet.status === 'finalized';

  const activeCount = useMemo(() => lines.filter((l) => l.hasActivity).length, [lines]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(PRODUCT_CATEGORIES);
    for (const l of lines) {
      if (l.category) set.add(l.category);
    }
    return Array.from(set);
  }, [lines]);

  const filteredLines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return lines.filter((line) => {
      if (onlyDispatched && !line.hasActivity) return false;
      if (selectedCategory !== 'ALL' && line.category !== selectedCategory) return false;
      if (
        q &&
        !line.productName.toLowerCase().includes(q) &&
        !line.packSize.toLowerCase().includes(q) &&
        !line.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [lines, searchTerm, selectedCategory, onlyDispatched]);

  const totalOutCtnEq = useMemo(
    () => lines.reduce((acc, l) => acc + l.outTotalPcs / Math.max(1, l.pcsPerCtn), 0),
    [lines]
  );

  const totalPayable = sheet.previousDue + sheet.netSalesTotal;
  const totalCollectedAndCredits =
    sheet.discountTotal + sheet.expenseTotal + sheet.cashReceived + sheet.digitalReceived;

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    onAddQuickCustomLine(
      quickName.trim(),
      Math.max(1, Number(quickPcs) || 1),
      Math.max(0, Number(quickRate) || 0)
    );
    setQuickName('');
    setQuickPcs('24');
    setQuickRate('0');
    setShowQuickAdd(false);
  };

  const numInputClass =
    'w-14 h-9 px-1.5 text-center font-mono tabular-nums text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100 disabled:text-slate-500';

  return (
    <div className="space-y-6">
      {/* Sheet Header Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>দৈনিক DSR ডিসপ্যাচ ও ক্যাশ লেজার</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{sheet.memoNo}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isLocked
                    ? 'font-semibold text-amber-700'
                    : 'font-semibold text-emerald-700'
                }
              >
                {isLocked ? 'চূড়ান্ত লক করা' : 'খোলা হিসাব'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              দৈনিক পণ্য প্রদান, ফেরত ও আদায় খাতা
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onNewSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-4 h-4" />
              নতুন শীট
            </button>

            <button
              type="button"
              onClick={onOpenPrintPreview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Eye className="w-4 h-4" />
              মেমো প্রিভিউ
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              A4 প্রিন্ট
            </button>

            {!isLocked && (
              <button
                type="button"
                onClick={onSaveSheet}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? 'সংরক্ষণ হচ্ছে...'
                  : isSignedIn
                  ? 'হিসাব সেভ করুন'
                  : 'ড্রাফট সেভ করুন'}
              </button>
            )}
          </div>
        </div>

        {/* Metadata Form Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ</label>
            <input
              type="date"
              value={sheet.date}
              disabled={isLocked}
              onChange={(e) => onUpdateSheetMeta({ date: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">তালিকা থেকে DSR বাছুন</label>
            <select
              value={dsrs.some((d) => d.id === sheet.dsrId) ? sheet.dsrId : ''}
              disabled={isLocked}
              onChange={(e) => onSelectDsr(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            >
              {dsrs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              DSR নাম (পছন্দমতো লিখুন)
            </label>
            <input
              type="text"
              required
              disabled={isLocked}
              value={sheet.dsrName}
              placeholder="যেমন: মোঃ করিম / নিজের পছন্দের নাম"
              onChange={(e) => onUpdateSheetMeta({ dsrName: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">রুট / বাজার</label>
            <input
              type="text"
              value={sheet.routeName}
              disabled={isLocked}
              placeholder="যেমন: মেইন বাজার ও স্টেশন রোড"
              onChange={(e) => onUpdateSheetMeta({ routeName: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">মেমো নম্বর</label>
            <input
              type="text"
              value={sheet.memoNo}
              disabled={isLocked}
              onChange={(e) => onUpdateSheetMeta({ memoNo: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            />
          </div>
        </div>
      </section>

      {/* 4-Column Summary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">আজকের নিট বিক্রয়</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ৳ {formatMoney(sheet.netSalesTotal)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {activeCount}টি পণ্য · {totalOutCtnEq.toFixed(1)} কার্টুন প্রদান
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট প্রাপ্য (পূর্বের + আজকের)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ৳ {formatMoney(totalPayable)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            পূর্বের বকেয়া: ৳ {formatMoney(sheet.previousDue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট জমা ও সমন্বয়</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            ৳ {formatMoney(totalCollectedAndCredits)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            নগদ: ৳ {formatMoney(sheet.cashReceived)} · ছাড়/খরচ: ৳{' '}
            {formatMoney(sheet.discountTotal + sheet.expenseTotal)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {sheet.closingDue > 0 ? 'আজকের শেষে নিট বকেয়া' : 'আজকের শেষে হিসাব অবস্থা'}
          </p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              sheet.closingDue > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            ৳ {formatMoney(Math.abs(sheet.closingDue))}
          </p>
          <p
            className={`text-xs font-medium mt-1 ${
              sheet.closingDue > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {sheet.closingDue > 0
              ? 'বকেয়া পাওনা রয়েছে'
              : sheet.closingDue < 0
              ? 'অতিরিক্ত জমা রয়েছে'
              : 'সম্পূর্ণ পরিশোধিত'}
          </p>
        </div>
      </section>

      {/* Product Dispatch & Return Grid */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="পণ্যের নাম বা সাইজ খুঁজুন..."
                className="w-full h-10 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
            >
              <option value="ALL">সব ক্যাটাগরি</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setOnlyDispatched(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  !onlyDispatched
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সব পণ্য ({lines.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyDispatched(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  onlyDispatched
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                শুধু প্রদানকৃত ({activeCount})
              </button>
            </div>
          </div>

          {!isLocked && (
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  তাৎক্ষণিক পণ্য যোগ
                </button>
              )}

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  সংখ্যা রিসেট
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetQuantities();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 whitespace-nowrap shrink-0"
                  >
                    হ্যাঁ, শূন্য করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    বাতিল
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick Custom Product Row (Admin only) */}
        {showQuickAdd && !isLocked && isAdmin && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                কাস্টম পণ্যের নাম
              </label>
              <input
                type="text"
                required
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="যেমন: PRAN UHT Milk Chocolate 1L"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
            <div className="w-28">
              <label className="block text-xs font-medium text-slate-600 mb-1">পিস / কার্টুন</label>
              <input
                type="number"
                min={1}
                value={quickPcs}
                onChange={(e) => setQuickPcs(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
            <div className="w-32">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                TP দর (৳)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={quickRate}
                onChange={(e) => setQuickRate(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-4 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              তালিকায় যোগ করুন
            </button>
          </form>
        )}

        {/* High-Density Data Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-10 text-center">ক্রঃ</th>
                <th className="py-2.5 px-3 min-w-[230px]">পণ্যের বিবরণ</th>
                <th className="py-2.5 px-2 w-28 text-right">TP দর (৳)</th>
                <th className="py-2.5 px-2 text-center bg-emerald-50/60 border-x border-slate-200">
                  প্রদান (কার্টুন · পিস)
                </th>
                <th className="py-2.5 px-2 text-center bg-amber-50/60 border-r border-slate-200">
                  ফেরত (কার্টুন · পিস)
                </th>
                <th className="py-2.5 px-2 w-20 text-center">ড্যামেজ (পিস)</th>
                <th className="py-2.5 px-3 w-32 text-right">নিট বিক্রয়</th>
                <th className="py-2.5 px-3 w-28 text-right">মোট টাকা (৳)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    {lines.length === 0
                      ? `এখনও কোনো পণ্য যোগ করা হয়নি। শুধুমাত্র অ্যাডমিন (${OWNER_ADMIN_EMAIL}) "পণ্য ও TP দর" ট্যাব থেকে পণ্যের নাম ও দর যোগ করতে পারবেন।`
                      : onlyDispatched
                      ? 'এখনও কোনো পণ্য প্রদান বা ফেরত এন্ট্রি করা হয়নি। "সব পণ্য" ট্যাবে গিয়ে পরিমাণ লিখুন।'
                      : 'খুঁজে পাওয়া যায়নি। অন্য নাম বা ক্যাটাগরি দিয়ে খুঁজুন।'}
                  </td>
                </tr>
              ) : (
                filteredLines.map((line, index) => (
                  <tr
                    key={line.productId}
                    className={`transition-colors ${
                      line.hasActivity ? 'bg-emerald-50/25 hover:bg-emerald-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 text-center text-xs font-mono tabular-nums text-slate-500">
                      {index + 1}
                    </td>

                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900 leading-snug">
                        {line.productName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {line.category}
                        <span aria-hidden="true"> · </span>
                        {line.packSize}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{line.pcsPerCtn} পিস/কার্টুন</span>
                      </div>
                    </td>

                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {isAdmin ? (
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={isLocked}
                          value={line.ratePerPc === 0 ? '' : line.ratePerPc}
                          placeholder="TP লিখুন"
                          onChange={(e) => {
                            const tpVal = Math.max(0, Number(e.target.value) || 0);
                            onUpdateLine(line.productId, {
                              ratePerCtn: Math.round(tpVal * line.pcsPerCtn * 10000) / 10000,
                            });
                          }}
                          className="w-24 h-9 px-2 text-right font-mono tabular-nums text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
                        />
                      ) : (
                        <span className="text-sm font-medium text-slate-900">
                          {line.ratePerPc > 0 ? `৳ ${formatMoney(line.ratePerPc)}` : '—'}
                        </span>
                      )}
                    </td>

                    {/* Out: Ctn + Pcs */}
                    <td className="py-2 px-2 bg-emerald-50/30 border-x border-slate-200">
                      <div className="flex items-center justify-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          aria-label={`${line.productName} প্রদান কার্টুন`}
                          value={line.outCtn === 0 ? '' : line.outCtn}
                          placeholder="কাঃ"
                          onChange={(e) =>
                            onUpdateLine(line.productId, {
                              outCtn: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={numInputClass}
                        />
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          aria-label={`${line.productName} প্রদান পিস`}
                          value={line.outPcs === 0 ? '' : line.outPcs}
                          placeholder="পিস"
                          onChange={(e) =>
                            onUpdateLine(line.productId, {
                              outPcs: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={numInputClass}
                        />
                      </div>
                    </td>

                    {/* Return: Ctn + Pcs */}
                    <td className="py-2 px-2 bg-amber-50/30 border-r border-slate-200">
                      <div className="flex items-center justify-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          aria-label={`${line.productName} ফেরত কার্টুন`}
                          value={line.retCtn === 0 ? '' : line.retCtn}
                          placeholder="কাঃ"
                          onChange={(e) =>
                            onUpdateLine(line.productId, {
                              retCtn: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={numInputClass}
                        />
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          aria-label={`${line.productName} ফেরত পিস`}
                          value={line.retPcs === 0 ? '' : line.retPcs}
                          placeholder="পিস"
                          onChange={(e) =>
                            onUpdateLine(line.productId, {
                              retPcs: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={numInputClass}
                        />
                      </div>
                    </td>

                    {/* Damage */}
                    <td className="py-2 px-2 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        aria-label={`${line.productName} ড্যামেজ পিস`}
                        value={line.dmgPcs === 0 ? '' : line.dmgPcs}
                        placeholder="0"
                        onChange={(e) =>
                          onUpdateLine(line.productId, {
                            dmgPcs: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={numInputClass}
                      />
                    </td>

                    <td className="py-2 px-3 text-right text-xs font-mono tabular-nums text-slate-700">
                      {line.hasActivity
                        ? formatQtyDisplay(line.netCtnPart, line.netPcsPart, line.pcsPerCtn)
                        : '—'}
                    </td>

                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums font-semibold ${
                        line.lineTotal < 0
                          ? 'text-red-600'
                          : line.lineTotal > 0
                          ? 'text-slate-900'
                          : 'text-slate-400'
                      }`}
                    >
                      {line.hasActivity ? `৳ ${formatMoney(line.lineTotal)}` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Financial Settlement Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Cash, Discounts & Expenses Entry */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            নগদ জমা, ডিসকাউন্ট ও খরচের হিসাব
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                পূর্বের বকেয়া (৳)
              </label>
              <input
                type="number"
                step="any"
                disabled={isLocked}
                value={sheet.previousDue === 0 ? '' : sheet.previousDue}
                placeholder="0"
                onChange={(e) =>
                  onUpdateSheetMeta({ previousDue: Number(e.target.value) || 0 })
                }
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                নগদ জমা (Cash Received ৳)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                disabled={isLocked}
                value={sheet.cashReceived === 0 ? '' : sheet.cashReceived}
                placeholder="0"
                onChange={(e) =>
                  onUpdateSheetMeta({ cashReceived: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                বিকাশ / নগদ / ব্যাংক জমা (৳)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                disabled={isLocked}
                value={sheet.digitalReceived === 0 ? '' : sheet.digitalReceived}
                placeholder="0"
                onChange={(e) =>
                  onUpdateSheetMeta({ digitalReceived: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                বাজার ডিসকাউন্ট / কমিশন (৳)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                disabled={isLocked}
                value={sheet.discountTotal === 0 ? '' : sheet.discountTotal}
                placeholder="0"
                onChange={(e) =>
                  onUpdateSheetMeta({ discountTotal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                গাড়ি ভাড়া / নাস্তা / অন্যান্য খরচ (৳)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                disabled={isLocked}
                value={sheet.expenseTotal === 0 ? '' : sheet.expenseTotal}
                placeholder="0"
                onChange={(e) =>
                  onUpdateSheetMeta({ expenseTotal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                খরচের বিবরণ
              </label>
              <input
                type="text"
                disabled={isLocked}
                value={sheet.expenseNote}
                placeholder="যেমন: ভ্যান ভাড়া ও DSR নাস্তা"
                onChange={(e) => onUpdateSheetMeta({ expenseNote: e.target.value })}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              বিশেষ নোট / মন্তব্য
            </label>
            <textarea
              rows={2}
              disabled={isLocked}
              value={sheet.notes}
              placeholder="দোকান বাকি বা পরবর্তী দিনের কোনো নির্দেশনা থাকলে লিখুন..."
              onChange={(e) => onUpdateSheetMeta({ notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-100"
            />
          </div>
        </div>

        {/* Right: Step-by-Step Balance Summary */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            চূড়ান্ত ব্যালেন্স হিসাব
          </h2>

          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">আজকের নিট বিক্রয়</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                ৳ {formatMoney(sheet.netSalesTotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">(+) পূর্বের বকেয়া</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                ৳ {formatMoney(sheet.previousDue)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 font-semibold">
              <dt className="text-slate-900">মোট প্রাপ্য</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                ৳ {formatMoney(totalPayable)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">(-) ডিসকাউন্ট ও খরচ</dt>
              <dd className="font-mono tabular-nums text-slate-700">
                ৳ {formatMoney(sheet.discountTotal + sheet.expenseTotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">(-) নগদ ও অনলাইন জমা</dt>
              <dd className="font-mono tabular-nums text-emerald-700 font-medium">
                ৳ {formatMoney(sheet.cashReceived + sheet.digitalReceived)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <dt className="font-bold text-slate-900">
                {sheet.closingDue > 0 ? 'আজকের শেষে নিট বকেয়া' : 'আজকের শেষে জের'}
              </dt>
              <dd
                className={`text-xl font-bold font-mono tabular-nums ${
                  sheet.closingDue > 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                ৳ {formatMoney(sheet.closingDue)}
              </dd>
            </div>
          </dl>

          {!isLocked && isSignedIn && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              {isAdmin && (
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncTpOnSave}
                    onChange={(e) => onToggleSyncTpOnSave(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>হিসাব সেভ করার সময় পরিবর্তিত TP দর মূল তালিকায় সংরক্ষণ করুন</span>
                </label>
              )}

              {!confirmFinalize ? (
                <button
                  type="button"
                  onClick={() => setConfirmFinalize(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Lock className="w-4 h-4" />
                  হিসাব চূড়ান্ত লক করুন (Finalize)
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-amber-800">
                    লক করলে এডিট বন্ধ থাকবে (শুধুমাত্র অ্যাডমিন আনলক করতে পারবেন)। নিশ্চিত?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setConfirmFinalize(false);
                        onFinalizeSheet();
                      }}
                      className="flex-1 px-3 py-2 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                    >
                      হ্যাঁ, চূড়ান্ত লক করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmFinalize(false)}
                      className="px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
                    >
                      বাতিল
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {isLocked && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-amber-700 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>এই হিসাবটি চূড়ান্তভাবে সংরক্ষিত ও লক করা আছে।</span>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={onUnlockSheet}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  অ্যাডমিন আনলক (পুনরায় এডিট করুন)
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
