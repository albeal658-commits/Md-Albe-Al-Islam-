import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, Search, ShieldCheck, Trash2, Users } from 'lucide-react';
import { ADMIN_NAME, OWNER_ADMIN_EMAIL } from '../data/defaultCatalog';
import { AccessLogEntry, AuthMethodType } from '../types/ledger';

interface AdminAccessMonitorProps {
  logs: AccessLogEntry[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
}

function formatMethodLabel(method: AuthMethodType): string {
  switch (method) {
    case 'username_password':
      return 'ইউজারনেম ও পাসওয়ার্ড';
    case 'phone_otp':
      return 'মোবাইল OTP';
    case 'gmail_otp':
      return 'Gmail ইমেইল OTP';
    case 'google_gmail':
      return 'Gmail (Google যাচাই)';
    default:
      return method;
  }
}

function formatTimestampBn(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('bn-BD', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function summarizeDeviceInfo(ua: string): string {
  if (!ua) return '';
  const isMobile = /Android|iPhone|iPad|Mobile/i.test(ua);
  const platform = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
    ? 'iPhone/iPad'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'Mac'
    : isMobile
    ? 'Mobile'
    : 'Desktop';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Safari/i.test(ua)
    ? 'Safari'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return `${platform} · ${browser}`;
}

export const AdminAccessMonitor: React.FC<AdminAccessMonitorProps> = ({
  logs,
  loading,
  onRefresh,
  onDeleteLog,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((entry) => {
      if (q) {
        const hay = `${entry.contact} ${entry.displayName} ${entry.deviceInfo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchTerm]);

  const counts = useMemo(() => {
    let mobileCount = 0;
    let desktopCount = 0;
    const uniqueNames = new Set<string>();
    for (const l of logs) {
      if (/Android|iPhone|iPad|Mobile/i.test(l.deviceInfo)) mobileCount += 1;
      else desktopCount += 1;
      if (l.displayName) uniqueNames.add(l.displayName.toLowerCase());
    }
    return {
      total: logs.length,
      mobileCount,
      desktopCount,
      unique: uniqueNames.size,
    };
  }, [logs]);

  const handleExportLogsCsv = () => {
    const headers = ['Name', 'AuthMethod', 'Username', 'Device', 'LoggedInAt'];
    const rows = filteredLogs.map((l) =>
      [
        `"${(l.displayName || 'ব্যবহারকারী').replace(/"/g, '""')}"`,
        formatMethodLabel(l.authMethod),
        `"${l.contact.replace(/"/g, '""')}"`,
        `"${summarizeDeviceInfo(l.deviceInfo)}"`,
        l.loggedInAtIso,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pran-dsr-access-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Admin Monitor Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs text-slate-500">
              অ্যাপ্লিকেশন অ্যাডমিন: {ADMIN_NAME} ({OWNER_ADMIN_EMAIL})
            </p>
            <h1 className="text-xl font-bold text-slate-900">
              ব্যবহারকারী প্রবেশ তালিকা (প্রবেশ লগ)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filteredLogs.length === 0}
              onClick={handleExportLogsCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              CSV ডাউনলোড
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              তালিকা রিফ্রেশ করুন
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="নাম, ইউজারনেম বা ডিভাইস খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
            />
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোট সফল প্রবেশ (স্বতন্ত্র নাম: {counts.unique})</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {counts.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">মোবাইল ডিভাইস থেকে প্রবেশ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {counts.mobileCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">কম্পিউটার / ডেস্কটপ থেকে প্রবেশ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {counts.desktopCount}
          </p>
        </div>
      </section>

      {/* Logs Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900">
              এখনও কোনো প্রবেশ লগ পাওয়া যায়নি
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              যখনই কেউ User name ও Password দিয়ে লগইন করবেন, তার নাম, ডিভাইস ও সময় এখানে সংরক্ষিত হবে।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12 text-center">ক্রঃ</th>
                  <th className="py-3 px-4">প্রবেশকারীর নাম</th>
                  <th className="py-3 px-4">লগইন মাধ্যম</th>
                  <th className="py-3 px-4">ইউজার নেম</th>
                  <th className="py-3 px-4">প্রবেশের সময় ও ডিভাইস</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLogs.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {entry.displayName || 'ব্যবহারকারী'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">
                      {formatMethodLabel(entry.authMethod)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {entry.contact}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                      <div>{formatTimestampBn(entry.loggedInAtIso)}</div>
                      {entry.deviceInfo && (
                        <div className="text-[11px] text-slate-400 font-sans mt-0.5">
                          {summarizeDeviceInfo(entry.deviceInfo)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {confirmDeleteId === entry.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteLog(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded"
                          >
                            মুছুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs border border-slate-200 rounded"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          aria-label="লগ মুছুন"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>অ্যাক্সেস নিরাপত্তা (অ্যাডমিন: {ADMIN_NAME})</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          বর্তমানে শুধুমাত্র নির্ধারিত User name ও Password যাচাই সাপেক্ষে ওয়েবসাইটে প্রবেশ অনুমোদিত। সাহায্যের জন্য যোগাযোগ: {OWNER_ADMIN_EMAIL}
        </p>
      </section>
    </div>
  );
};
