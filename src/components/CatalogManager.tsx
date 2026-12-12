import React, { useMemo, useState } from 'react';
import {
  Check,
  Eraser,
  Lock,
  PackagePlus,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { ADMIN_NAME, OWNER_ADMIN_EMAIL, PRODUCT_CATEGORIES } from '../data/defaultCatalog';
import { sanitizeId } from '../lib/formatters';
import { ProductItem } from '../types/ledger';

interface CatalogManagerProps {
  products: ProductItem[];
  ownerId: string;
  isAdmin: boolean;
  onVerifyAdmin: () => Promise<void>;
  onSaveProduct: (item: ProductItem, isNew: boolean) => Promise<void>;
  onBatchSaveTpRates: (
    updates: Array<{ id: string; pcsPerCtn: number; tpRate: number }>
  ) => Promise<void>;
  onClearAllRates: () => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

function getTpValue(p: ProductItem): number {
  const pcs = Math.max(1, p.pcsPerCtn || 1);
  return Math.round((p.ratePerCtn / pcs) * 10000) / 10000;
}

export const CatalogManager: React.FC<CatalogManagerProps> = ({
  products,
  ownerId,
  isAdmin,
  onVerifyAdmin,
  onSaveProduct,
  onBatchSaveTpRates,
  onClearAllRates,
  onDeleteProduct,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [newPackSize, setNewPackSize] = useState('');
  const [newPcsPerCtn, setNewPcsPerCtn] = useState('1');
  const [newTpRate, setNewTpRate] = useState('');

  const [tpDrafts, setTpDrafts] = useState<Record<string, number>>({});
  const [savingBatchTp, setSavingBatchTp] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ProductItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const allCategories = useMemo(() => {
    const set = new Set<string>(PRODUCT_CATEGORIES);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.packSize.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, searchTerm, categoryFilter]);

  const dirtyTpEntries = useMemo(() => {
    if (!isAdmin) return [];
    const list: Array<{ id: string; pcsPerCtn: number; tpRate: number }> = [];
    for (const p of products) {
      if (Object.prototype.hasOwnProperty.call(tpDrafts, p.id)) {
        const draftTp = tpDrafts[p.id];
        if (draftTp !== getTpValue(p)) {
          list.push({ id: p.id, pcsPerCtn: p.pcsPerCtn, tpRate: draftTp });
        }
      }
    }
    return list;
  }, [isAdmin, products, tpDrafts]);

  const handleSaveBatchTp = async () => {
    if (!isAdmin || dirtyTpEntries.length === 0) return;
    setSavingBatchTp(true);
    try {
      await onBatchSaveTpRates(dirtyTpEntries);
      setTpDrafts({});
    } finally {
      setSavingBatchTp(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newName.trim()) return;
    const id = sanitizeId(`prod-${Date.now()}`);
    const pcs = Math.max(1, Number(newPcsPerCtn) || 1);
    const tp = Math.max(0, Number(newTpRate) || 0);
    const ratePerCtn = Math.round(tp * pcs * 10000) / 10000;
    const item: ProductItem = {
      id,
      ownerId,
      name: newName.trim(),
      category: newCategory.trim() || 'অন্যান্য',
      packSize: newPackSize.trim() || 'Standard',
      pcsPerCtn: pcs,
      ratePerCtn,
      mrpPerPc: tp,
      sortOrder: products.length + 1,
      active: true,
    };
    await onSaveProduct(item, true);
    setNewName('');
    setNewPackSize('');
    setNewPcsPerCtn('1');
    setNewTpRate('');
    setShowAddForm(false);
  };

  const startEdit = (p: ProductItem) => {
    if (!isAdmin) return;
    setEditingId(p.id);
    setEditDraft({ ...p });
  };

  const saveEdit = async () => {
    if (!isAdmin || !editDraft || !editDraft.name.trim()) return;
    await onSaveProduct(editDraft, false);
    setEditingId(null);
    setEditDraft(null);
  };

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                পণ্যের নাম ও দর পরিবর্তনের অনুমতি সীমাবদ্ধ (শুধুমাত্র দেখার জন্য)
              </p>
              <p className="text-amber-800 mt-0.5">
                শুধুমাত্র অ্যাডমিন ({ADMIN_NAME} · {OWNER_ADMIN_EMAIL}) এই Gmail দিয়ে লগইন করলে পণ্যের নাম ও TP দর যোগ বা পরিবর্তন করতে পারবেন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onVerifyAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            অ্যাডমিন যাচাই ({OWNER_ADMIN_EMAIL})
          </button>
        </section>
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? `অ্যাডমিন (${ADMIN_NAME}) পণ্যের নাম ও TP দর সম্পূর্ণ নিয়ন্ত্রণ করতে পারবেন`
                : 'নির্ধারিত পণ্য ও TP দর তালিকা'}
            </p>
            <h1 className="text-xl font-bold text-slate-900">পণ্য তালিকা ও TP দর নির্ধারণ</h1>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5">
              {dirtyTpEntries.length > 0 && (
                <button
                  type="button"
                  disabled={savingBatchTp}
                  onClick={handleSaveBatchTp}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-4 h-4" />
                  {savingBatchTp
                    ? 'সেভ হচ্ছে...'
                    : `পরিবর্তিত TP সেভ করুন (${dirtyTpEntries.length})`}
                </button>
              )}

              {products.length > 0 &&
                (!confirmClearAll ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eraser className="w-4 h-4" />
                    সব TP খালি করুন
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearAllRates();
                        setTpDrafts({});
                        setConfirmClearAll(false);
                      }}
                      className="px-3 py-2 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      হ্যাঁ, সব TP শূন্য করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg"
                    >
                      বাতিল
                    </button>
                  </div>
                ))}

              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                নতুন পণ্য যোগ
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="পণ্যের নাম, কোড বা ক্লাস খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            <option value="ALL">সব ক্যাটাগরি ({products.length})</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {showAddForm && isAdmin && (
          <form
            onSubmit={handleAdd}
            className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <datalist id="catalog-category-suggestions">
              {allCategories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">পণ্যের নাম</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="আপনার পণ্যের নাম লিখুন..."
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ক্যাটাগরি</label>
              <input
                type="text"
                list="catalog-category-suggestions"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="যেমন: UHT Milk"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">কোড / প্যাক</label>
              <input
                type="text"
                value={newPackSize}
                onChange={(e) => setNewPackSize(e.target.value)}
                placeholder="যেমন: 1L / 250ml"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">পিস/কার্টুন</label>
              <input
                type="number"
                min={1}
                value={newPcsPerCtn}
                onChange={(e) => setNewPcsPerCtn(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">TP দর (৳)</label>
              <input
                type="number"
                min={0}
                step="any"
                placeholder="TP লিখুন"
                value={newTpRate}
                onChange={(e) => setNewTpRate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-6 flex items-center gap-2">
              <button
                type="submit"
                className="h-10 px-5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                পণ্য সংরক্ষণ করুন
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="h-10 px-4 text-sm font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                বাতিল
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Catalog Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <PackagePlus className="w-8 h-8 text-slate-300 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900">
              {products.length === 0
                ? 'পণ্য তালিকা এখনও খালি রয়েছে'
                : 'খুঁজে পাওয়া যায়নি'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {products.length === 0
                ? isAdmin
                  ? '"নতুন পণ্য যোগ" বাটনে ক্লিক করে আপনার পছন্দমতো পণ্যের নাম ও TP দর নির্ধারণ করুন।'
                  : `শুধুমাত্র অ্যাডমিন (${OWNER_ADMIN_EMAIL}) পণ্যের নাম ও দর যোগ করতে পারবেন।`
                : 'অন্য নাম বা ক্যাটাগরি দিয়ে খুঁজুন।'}
            </p>
            {products.length === 0 && isAdmin && !showAddForm && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800"
              >
                <Plus className="w-4 h-4" />
                প্রথম পণ্য যোগ করুন
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-12 text-center">ক্রঃ</th>
                  <th className="py-3 px-4">পণ্যের নাম</th>
                  <th className="py-3 px-4">ক্লাস ও কোড</th>
                  <th className="py-3 px-3 text-right">পিস/কার্টুন</th>
                  <th className="py-3 px-4 text-right w-36">TP দর (৳)</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  {isAdmin && <th className="py-3 px-4 text-right">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p, idx) => {
                  const isEditing = isAdmin && editingId === p.id && editDraft;
                  const savedTp = getTpValue(p);
                  const currentTp = Object.prototype.hasOwnProperty.call(tpDrafts, p.id)
                    ? tpDrafts[p.id]
                    : savedTp;
                  const isTpModified = isAdmin && currentTp !== savedTp;

                  return (
                    <tr
                      key={p.id}
                      className={isTpModified ? 'bg-amber-50/40' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>

                      <td className="py-2.5 px-4">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.name}
                            onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                            className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md"
                          />
                        ) : (
                          <span className="font-medium text-slate-900">{p.name}</span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              list="catalog-category-suggestions"
                              value={editDraft.category}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, category: e.target.value })
                              }
                              className="w-28 h-9 px-2 text-xs border border-slate-300 rounded-md bg-white"
                            />
                            <input
                              type="text"
                              value={editDraft.packSize}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, packSize: e.target.value })
                              }
                              className="w-24 h-9 px-2 text-xs border border-slate-300 rounded-md"
                            />
                          </div>
                        ) : (
                          <span>
                            {p.category} · {p.packSize}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            value={editDraft.pcsPerCtn}
                            onChange={(e) => {
                              const nextPcs = Math.max(1, Number(e.target.value) || 1);
                              const prevTp = getTpValue(editDraft);
                              setEditDraft({
                                ...editDraft,
                                pcsPerCtn: nextPcs,
                                ratePerCtn: Math.round(prevTp * nextPcs * 10000) / 10000,
                              });
                            }}
                            className="w-16 h-9 px-2 text-right font-mono tabular-nums border border-slate-300 rounded-md"
                          />
                        ) : (
                          p.pcsPerCtn
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {isAdmin ? (
                          <input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="TP লিখুন"
                            value={currentTp === 0 ? '' : currentTp}
                            onChange={(e) => {
                              const nextTp = Math.max(0, Number(e.target.value) || 0);
                              setTpDrafts((prev) => ({ ...prev, [p.id]: nextTp }));
                            }}
                            className={`w-28 h-9 px-2.5 text-right font-mono tabular-nums text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 ${
                              isTpModified ? 'border-amber-500' : 'border-slate-200'
                            }`}
                          />
                        ) : (
                          <span className="font-semibold text-slate-900">
                            {savedTp > 0 ? `৳ ${savedTp}` : '—'}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-xs">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => onSaveProduct({ ...p, active: !p.active }, false)}
                            className={`font-medium ${
                              p.active ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {p.active ? 'চালু' : 'বন্ধ'}
                          </button>
                        ) : (
                          <span className={p.active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                            {p.active ? 'চালু' : 'বন্ধ'}
                          </span>
                        )}
                      </td>

                      {isAdmin && (
                        <td className="py-2.5 px-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={saveEdit}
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
                              {isTpModified && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onBatchSaveTpRates([
                                      { id: p.id, pcsPerCtn: p.pcsPerCtn, tpRate: currentTp },
                                    ]);
                                    setTpDrafts((prev) => {
                                      const next = { ...prev };
                                      delete next[p.id];
                                      return next;
                                    });
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800"
                                >
                                  সেভ
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                                aria-label="এডিট"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>

                              {confirmDeleteId === p.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteProduct(p.id);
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
                                  onClick={() => setConfirmDeleteId(p.id)}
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
        )}
      </section>
    </div>
  );
};
