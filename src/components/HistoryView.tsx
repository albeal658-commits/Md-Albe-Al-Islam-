import React, { useMemo, useState } from 'react';
import { Download, FileText, FolderOpen, Search, Trash2 } from 'lucide-react';
import { formatBanglaDate, formatMoney } from '../lib/formatters';
import { DsrProfile, DsrSheetRecord } from '../types/ledger';

interface HistoryViewProps {
  sheets: DsrSheetRecord[];
  dsrs: DsrProfile[];
  loading: boolean;
  isAdmin?: boolean;
  onOpenSheet: (sheet: DsrSheetRecord) => void;
  onDeleteSheet: (sheetId: string) => void;
  onStartNewSheet: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sheets,
  dsrs,
  loading,
  isAdmin = false,
  onOpenSheet,
  onDeleteSheet,
  onStartNewSheet,
}) => {
  const [selectedDsrId, setSelectedDsrId] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredSheets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sheets.filter((s) => {
      if (selectedDsrId !== 'ALL' && s.dsrId !== selectedDsrId) return false;
      if (q) {
        const hay = `${s.dsrName} ${s.routeName} ${s.memoNo} ${s.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sheets, selectedDsrId, searchTerm]);

  const totals = useMemo(() => {
    return filteredSheets.reduce(
      (acc, s) => {
        acc.sales += s.netSalesTotal;
        acc.collected += s.cashReceived + s.digitalReceived;
        acc.credits += s.discountTotal + s.expenseTotal;
        return acc;
      },
      { sales: 0, collected: 0, credits: 0 }
    );
  }, [filteredSheets]);

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'MemoNo',
      'DSR',
      'Route',
      'Items',
      'PreviousDue',
      'NetSales',
      'Discount',
      'Expense',
      'CashReceived',
      'DigitalReceived',
      'ClosingDue',
      'Status',
    ];
    const rows = filteredSheets.map((s) =>
      [
        s.date,
        s.memoNo,
        `"${s.dsrName.replace(/"/g, '""')}"`,
        `"${s.routeName.replace(/"/g, '""')}"`,
        s.itemCount,
        s.previousDue,
        s.netSalesTotal,
        s.discountTotal,
        s.expenseTotal,
        s.cashReceived,
        s.digitalReceived,
        s.closingDue,
        s.status,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pran-dsr-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs text-slate-500">সংরক্ষিত দৈনিক লেজার আর্কাইভ</p>
            <h1 className="text-xl font-bold text-slate-900">DSR হিসাবের ইতিহাস ও রিপোর্ট</h1>
          </div>

          <button
            type="button"
            disabled={filteredSheets.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            CSV ডাউনলোড
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="মেমো নং, রুট বা DSR নাম দিয়ে খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
            />
          </div>

          <select
            value={selectedDsrId}
            onChange={(e) => setSelectedDsrId(e.target.value)}
            className="h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
          >
            <option value="ALL">সকল DSR</option>
            {dsrs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট নিট বিক্রয় ({filteredSheets.length}টি শীট)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ৳ {formatMoney(totals.sales)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট নগদ ও অনলাইন আদায়</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            ৳ {formatMoney(totals.collected)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট ডিসকাউন্ট ও খরচ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-700 mt-1">
            ৳ {formatMoney(totals.credits)}
          </p>
        </div>
      </section>

      {/* Sheets Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredSheets.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900">
              এখনও কোনো হিসাব সংরক্ষিত নেই
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              দৈনিক হিসাব খাতায় পণ্য প্রদান ও আদায় এন্ট্রি করে "হিসাব সেভ করুন" বাটনে ক্লিক করলে এখানে তালিকা দেখা যাবে।
            </p>
            <button
              type="button"
              onClick={onStartNewSheet}
              className="px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
            >
              দৈনিক হিসাব শুরু করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">তারিখ ও মেমো</th>
                  <th className="py-3 px-4">DSR ও রুট</th>
                  <th className="py-3 px-3 text-right">পণ্য</th>
                  <th className="py-3 px-4 text-right">নিট বিক্রয় (৳)</th>
                  <th className="py-3 px-4 text-right">আদায় (৳)</th>
                  <th className="py-3 px-4 text-right">সমাপনী বকেয়া (৳)</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSheets.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatBanglaDate(s.date)}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-500">
                        {s.memoNo}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.dsrName}</div>
                      <div className="text-xs text-slate-500">{s.routeName || '—'}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {s.itemCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      ৳ {formatMoney(s.netSalesTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      ৳ {formatMoney(s.cashReceived + s.digitalReceived)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        s.closingDue > 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      ৳ {formatMoney(s.closingDue)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          s.status === 'finalized'
                            ? 'font-semibold text-amber-700'
                            : 'font-medium text-slate-600'
                        }
                      >
                        {s.status === 'finalized' ? 'চূড়ান্ত লক' : 'খোলা'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenSheet(s)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          খুলুন
                        </button>

                        {(isAdmin || s.status !== 'finalized') &&
                          (confirmDeleteId === s.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSheet(s.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
                              >
                                নিশ্চিত
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50"
                              >
                                না
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label="হিসাব মুছুন"
                              onClick={() => setConfirmDeleteId(s.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
