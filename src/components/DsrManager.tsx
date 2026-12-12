import React, { useEffect, useState } from 'react';
import { Check, Mail, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { ADMIN_NAME, OWNER_ADMIN_EMAIL } from '../data/defaultCatalog';
import { formatMoney, sanitizeId } from '../lib/formatters';
import { DealerProfile, DsrProfile } from '../types/ledger';

interface DsrManagerProps {
  dealer: DealerProfile;
  dsrs: DsrProfile[];
  ownerId: string;
  isAdmin: boolean;
  onVerifyAdmin: () => Promise<void>;
  onSaveDealer: (dealer: DealerProfile) => Promise<void>;
  onSaveDsr: (dsr: DsrProfile, isNew: boolean) => Promise<void>;
  onDeleteDsr: (dsrId: string) => Promise<void>;
}

export const DsrManager: React.FC<DsrManagerProps> = ({
  dealer,
  dsrs,
  ownerId,
  isAdmin,
  onVerifyAdmin,
  onSaveDealer,
  onSaveDsr,
  onDeleteDsr,
}) => {
  const [dealerForm, setDealerForm] = useState<DealerProfile>(dealer);
  const [savingDealer, setSavingDealer] = useState(false);

  useEffect(() => {
    setDealerForm(dealer);
  }, [dealer]);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRoute, setNewRoute] = useState('');
  const [newDue, setNewDue] = useState('0');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<DsrProfile | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDealerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDealer(true);
    try {
      await onSaveDealer(dealerForm);
    } finally {
      setSavingDealer(false);
    }
  };

  const handleAddDsr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const dsr: DsrProfile = {
      id: sanitizeId(`dsr-${Date.now()}`),
      ownerId,
      name: newName.trim(),
      phone: newPhone.trim(),
      defaultRoute: newRoute.trim(),
      openingDue: Number(newDue) || 0,
      active: true,
    };
    await onSaveDsr(dsr, true);
    setNewName('');
    setNewPhone('');
    setNewRoute('');
    setNewDue('0');
    setShowAdd(false);
  };

  return (
    <div className="space-y-8">
      {/* Dealer Point & Admin Control Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500">
              A4 প্রিন্ট মেমো ও অ্যাডমিন কন্ট্রোল ({ADMIN_NAME} · {OWNER_ADMIN_EMAIL})
            </p>
            <h2 className="text-lg font-bold text-slate-900">ডিলার পয়েন্ট ও DSR সেটিংস</h2>
          </div>
          {!isAdmin ? (
            <button
              type="button"
              onClick={onVerifyAdmin}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              অ্যাডমিন যাচাই ({OWNER_ADMIN_EMAIL})
            </button>
          ) : (
            <span className="text-xs font-medium text-emerald-700">
              অ্যাডমিন: {ADMIN_NAME}
            </span>
          )}
        </div>

        <form onSubmit={handleDealerSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ডিলার পয়েন্টের নাম
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={dealerForm.dealerPointName}
              onChange={(e) =>
                setDealerForm({ ...dealerForm, dealerPointName: e.target.value })
              }
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              প্রোপ্রাইটর / ডিলারের নাম
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={dealerForm.ownerName}
              onChange={(e) => setDealerForm({ ...dealerForm, ownerName: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              মোবাইল নম্বর (প্রিন্ট মেমোতে দেখানো হবে)
            </label>
            <input
              type="tel"
              disabled={!isAdmin}
              value={dealerForm.phone}
              placeholder="017XXXXXXXX"
              onChange={(e) => setDealerForm({ ...dealerForm, phone: e.target.value })}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">ঠিকানা / বাজার</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={dealerForm.address}
              placeholder="ডিলার পয়েন্টের ঠিকানা..."
              onChange={(e) => setDealerForm({ ...dealerForm, address: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-100"
            />
          </div>

          {isAdmin && (
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingDealer}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                <Save className="w-4 h-4" />
                {savingDealer ? 'সেভ হচ্ছে...' : 'ডিলার তথ্য সেভ করুন'}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* DSR Roster Management */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">ডেলিভারি ও বিক্রয় প্রতিনিধি</p>
            <h2 className="text-lg font-bold text-slate-900">DSR তালিকা ও রুট সেটআপ</h2>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              নতুন DSR যোগ করুন
            </button>
          )}
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddDsr}
            className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DSR নাম</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="যেমন: মোঃ হাসান"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">মোবাইল</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="017XX-XXXXXX"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ডিফল্ট রুট</label>
              <input
                type="text"
                value={newRoute}
                onChange={(e) => setNewRoute(e.target.value)}
                placeholder="বাজার / রোড"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                প্রারম্ভিক বকেয়া (৳)
              </label>
              <input
                type="number"
                step="any"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="h-10 px-4 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                যোগ করুন
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-10 px-3 text-sm border border-slate-200 bg-white text-slate-700 rounded-lg"
              >
                বাতিল
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">DSR নাম</th>
                <th className="py-3 px-4">মোবাইল</th>
                <th className="py-3 px-4">ডিফল্ট রুট / বাজার</th>
                <th className="py-3 px-4 text-right">প্রারম্ভিক বকেয়া (৳)</th>
                <th className="py-3 px-4">অবস্থা</th>
                {isAdmin && <th className="py-3 px-4 text-right">অ্যাকশন</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {dsrs.map((d) => {
                const isEditing = editingId === d.id && editDraft;
                return (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDraft.name}
                          onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                          className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md"
                        />
                      ) : (
                        d.name
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDraft.phone}
                          onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                          className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md"
                        />
                      ) : (
                        d.phone || '—'
                      )}
                    </td>

                    <td className="py-3 px-4 text-slate-600">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDraft.defaultRoute}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, defaultRoute: e.target.value })
                          }
                          className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md"
                        />
                      ) : (
                        d.defaultRoute || '—'
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="any"
                          value={editDraft.openingDue}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              openingDue: Number(e.target.value) || 0,
                            })
                          }
                          className="w-28 h-9 px-2 text-right font-mono border border-slate-300 rounded-md"
                        />
                      ) : (
                        `৳ ${formatMoney(d.openingDue)}`
                      )}
                    </td>

                    <td className="py-3 px-4 text-xs">
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => onSaveDsr({ ...d, active: !d.active }, false)}
                          className={`font-medium ${
                            d.active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {d.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </button>
                      ) : (
                        <span className={d.active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {d.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </span>
                      )}
                    </td>

                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await onSaveDsr(editDraft, false);
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="p-1.5 bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                              aria-label="সেভ"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="p-1.5 border border-slate-200 text-slate-600 rounded-md hover:bg-slate-100"
                              aria-label="বাতিল"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(d.id);
                                setEditDraft({ ...d });
                              }}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                              aria-label="এডিট"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {confirmDeleteId === d.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteDsr(d.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded"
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
                                onClick={() => setConfirmDeleteId(d.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                                aria-label="মুছুন"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Support & Help Contact Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            অ্যাপ্লিকেশন সহায়তা ও যোগাযোগ
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            অ্যাপ্লিকেশনে কোনো সমস্যা বা সাহায্যের প্রয়োজন হলে সরাসরি অ্যাপ্লিকেশন অ্যাডমিন{' '}
            <strong className="text-slate-900">{ADMIN_NAME}</strong>-এর সাথে যোগাযোগ করুন।
          </p>
        </div>
        <a
          href={`mailto:${OWNER_ADMIN_EMAIL}?subject=${encodeURIComponent(
            'PRAN DSR অ্যাপ্লিকেশন সহায়তা'
          )}`}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Mail className="w-4 h-4" />
          {OWNER_ADMIN_EMAIL}
        </a>
      </section>
    </div>
  );
};
