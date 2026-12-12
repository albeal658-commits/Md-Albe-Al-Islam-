import React from 'react';
import { ComputedSheetLine, DealerProfile, DsrSheetRecord } from '../types/ledger';
import { formatBanglaDate, formatMoney, formatQtyDisplay } from '../lib/formatters';

interface PrintMemoProps {
  dealer: DealerProfile;
  sheet: DsrSheetRecord;
  lines: ComputedSheetLine[];
  showPreviewModal: boolean;
  onClosePreview: () => void;
}

function MemoContent({
  dealer,
  sheet,
  lines,
}: {
  dealer: DealerProfile;
  sheet: DsrSheetRecord;
  lines: ComputedSheetLine[];
}) {
  const activeLines = lines.filter((l) => l.hasActivity);
  const totalPayable = sheet.previousDue + sheet.netSalesTotal;
  const totalDeductions =
    sheet.discountTotal + sheet.expenseTotal + sheet.cashReceived + sheet.digitalReceived;

  return (
    <div className="bg-white text-slate-900 w-full leading-tight">
      {/* Compact Dealer Header */}
      <div className="border-b-2 border-slate-800 pb-1.5 mb-1.5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-slate-900 leading-tight">
            {dealer.dealerPointName || 'PRAN UHT ও ডেইরি ডিলার পয়েন্ট'}
          </h1>
          <p className="text-[10px] text-slate-700 leading-tight">
            প্রোঃ {dealer.ownerName || 'MD Albe'}
            {dealer.phone ? ` · মোবাইল: ${dealer.phone}` : ''}
            {dealer.address ? ` · ${dealer.address}` : ''}
          </p>
        </div>
        <div className="text-right text-[10px] leading-tight shrink-0">
          <p className="font-bold text-slate-900">DSR দৈনিক বিক্রয় ও আদায় মেমো</p>
          <p className="font-mono tabular-nums text-slate-700">মেমো: {sheet.memoNo}</p>
        </div>
      </div>

      {/* Compact 1-Line Sheet Meta */}
      <div className="grid grid-cols-3 gap-2 text-[10px] border border-slate-400 rounded px-2 py-1 mb-1.5 bg-slate-50/50">
        <div className="truncate">
          <span className="text-slate-500">তারিখ: </span>
          <span className="font-semibold font-mono tabular-nums">
            {formatBanglaDate(sheet.date)}
          </span>
        </div>
        <div className="truncate">
          <span className="text-slate-500">DSR নাম: </span>
          <span className="font-semibold">{sheet.dsrName || '—'}</span>
        </div>
        <div className="truncate">
          <span className="text-slate-500">রুট: </span>
          <span className="font-semibold">{sheet.routeName || '—'}</span>
        </div>
      </div>

      {/* High-Density Single-Line Dispatched Products Table (Fits 20–30 items on 1 A4 page) */}
      <table className="w-full text-[9.5px] leading-tight border-collapse border border-slate-400 mb-1.5">
        <thead>
          <tr className="bg-slate-100 text-slate-900">
            <th className="border border-slate-400 px-1 py-0.5 text-center w-6">ক্রঃ</th>
            <th className="border border-slate-400 px-1.5 py-0.5 text-left">পণ্যের নাম</th>
            <th className="border border-slate-400 px-1 py-0.5 text-right w-14">TP (৳)</th>
            <th className="border border-slate-400 px-1 py-0.5 text-center w-16">প্রদান</th>
            <th className="border border-slate-400 px-1 py-0.5 text-center w-16">ফেরত</th>
            <th className="border border-slate-400 px-1 py-0.5 text-center w-10">ড্যামেজ</th>
            <th className="border border-slate-400 px-1 py-0.5 text-center w-16">নিট বিক্রয়</th>
            <th className="border border-slate-400 px-1.5 py-0.5 text-right w-20">মোট টাকা</th>
          </tr>
        </thead>
        <tbody>
          {activeLines.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="border border-slate-400 px-2 py-3 text-center text-slate-500"
              >
                কোনো পণ্য প্রদান করা হয়নি
              </td>
            </tr>
          ) : (
            activeLines.map((line, idx) => (
              <tr key={line.productId}>
                <td className="border border-slate-400 px-1 py-[2px] text-center font-mono tabular-nums whitespace-nowrap">
                  {idx + 1}
                </td>
                <td className="border border-slate-400 px-1.5 py-[2px] max-w-[230px] truncate whitespace-nowrap">
                  <span className="font-medium">{line.productName}</span>
                  <span className="text-[8.5px] text-slate-500 ml-1">
                    ({line.pcsPerCtn}পিস)
                  </span>
                </td>
                <td className="border border-slate-400 px-1 py-[2px] text-right font-mono tabular-nums whitespace-nowrap">
                  {line.ratePerPc > 0 ? formatMoney(line.ratePerPc) : '—'}
                </td>
                <td className="border border-slate-400 px-1 py-[2px] text-center font-mono tabular-nums whitespace-nowrap">
                  {formatQtyDisplay(line.outCtn, line.outPcs, line.pcsPerCtn)}
                </td>
                <td className="border border-slate-400 px-1 py-[2px] text-center font-mono tabular-nums whitespace-nowrap">
                  {formatQtyDisplay(line.retCtn, line.retPcs, line.pcsPerCtn)}
                </td>
                <td className="border border-slate-400 px-1 py-[2px] text-center font-mono tabular-nums whitespace-nowrap">
                  {line.dmgPcs > 0 ? `${line.dmgPcs}` : '—'}
                </td>
                <td className="border border-slate-400 px-1 py-[2px] text-center font-mono tabular-nums font-medium whitespace-nowrap">
                  {formatQtyDisplay(line.netCtnPart, line.netPcsPart, line.pcsPerCtn)}
                </td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                  {formatMoney(line.lineTotal)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Compact Financial Summary + Signatures */}
      <div className="memo-summary-block">
        <div className="grid grid-cols-2 gap-3 text-[9.5px] mt-1.5">
          <div className="border border-slate-400 p-2 space-y-1 flex flex-col justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 border-b border-slate-200 pb-0.5">
                খরচ ও মন্তব্য (মোট আইটেম: {activeLines.length}টি)
              </p>
              <p className="text-slate-700 leading-snug">
                খরচের বিবরণ: <span className="font-medium">{sheet.expenseNote || '—'}</span>
              </p>
              <p className="text-slate-700 leading-snug">
                মন্তব্য: <span className="font-medium">{sheet.notes || '—'}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-5 text-[9.5px] text-slate-700">
              <div className="border-t border-slate-500 pt-0.5 text-center">DSR স্বাক্ষর</div>
              <div className="border-t border-slate-500 pt-0.5 text-center">
                ডিলার ({dealer.ownerName || 'MD Albe'})
              </div>
            </div>
          </div>

          <table className="w-full text-[9.5px] leading-tight border-collapse border border-slate-400">
            <tbody>
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">আজকের নিট বিক্রয়</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums font-semibold">
                  ৳ {formatMoney(sheet.netSalesTotal)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">পূর্বের বকেয়া</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(sheet.previousDue)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-semibold">
                <td className="border border-slate-400 px-1.5 py-[2px]">মোট প্রাপ্য</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(totalPayable)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">ডিসকাউন্ট / কমিশন</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(sheet.discountTotal)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">গাড়ি ভাড়া / অন্যান্য খরচ</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(sheet.expenseTotal)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">নগদ জমা</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(sheet.cashReceived)}
                </td>
              </tr>
              {sheet.digitalReceived > 0 && (
                <tr>
                  <td className="border border-slate-400 px-1.5 py-[2px]">বিকাশ / ব্যাংক জমা</td>
                  <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                    ৳ {formatMoney(sheet.digitalReceived)}
                  </td>
                </tr>
              )}
              <tr>
                <td className="border border-slate-400 px-1.5 py-[2px]">মোট সমন্বয় ও জমা</td>
                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono tabular-nums">
                  ৳ {formatMoney(totalDeductions)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-400 px-1.5 py-0.5">
                  {sheet.closingDue > 0 ? 'আজকের শেষে নিট বকেয়া' : 'আজকের শেষে জের / পরিশোধিত'}
                </td>
                <td className="border border-slate-400 px-1.5 py-0.5 text-right font-mono tabular-nums">
                  ৳ {formatMoney(sheet.closingDue)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export const PrintMemo: React.FC<PrintMemoProps> = ({
  dealer,
  sheet,
  lines,
  showPreviewModal,
  onClosePreview,
}) => {
  const activeCount = lines.filter((l) => l.hasActivity).length;

  return (
    <>
      {/* Hidden on screen, visible ONLY during A4 Print */}
      <div className="print-only">
        <MemoContent dealer={dealer} sheet={sheet} lines={lines} />
      </div>

      {/* Optional On-Screen A4 Preview Modal */}
      {showPreviewModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  A4 প্রিন্ট মেমো প্রিভিউ — {activeCount}টি আইটেম (এক পেজে ২০–৩০টি আইটেম প্রিন্ট উপযোগী)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  মেমো নং {sheet.memoNo} · {formatBanglaDate(sheet.date)} · {sheet.dsrName}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
                >
                  প্রিন্ট করুন (A4)
                </button>
                <button
                  type="button"
                  onClick={onClosePreview}
                  className="px-4 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto bg-slate-100">
              <div className="bg-white border border-slate-200 p-4 mx-auto max-w-[210mm]">
                <MemoContent dealer={dealer} sheet={sheet} lines={lines} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
