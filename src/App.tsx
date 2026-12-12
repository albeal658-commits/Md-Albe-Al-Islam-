import React, { useCallback, useMemo, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { LogOut, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { AdminAccessMonitor } from './components/AdminAccessMonitor';
import { CatalogManager } from './components/CatalogManager';
import { DsrManager } from './components/DsrManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { LedgerWorkspace } from './components/LedgerWorkspace';
import { LoginGate } from './components/LoginGate';
import { PrintMemo } from './components/PrintMemo';
import {
  ADMIN_NAME,
  DEFAULT_DEALER_INFO,
  DEFAULT_DSRS,
  OWNER_ADMIN_EMAIL,
} from './data/defaultCatalog';
import { auth, googleProvider } from './firebase';
import {
  computeLine,
  generateMemoNo,
  getTodayIsoDate,
  sanitizeId,
} from './lib/formatters';
import {
  batchUpdateProductRatesCloud,
  clearAllProductRatesCloud,
  deleteAccessLogCloud,
  deleteDsrCloud,
  deleteProductCloud,
  deleteSheetCloud,
  fetchAccessLogsCloud,
  fetchBootstrapWorkspace,
  fetchSheetItems,
  finalizeSheetCloud,
  loginAsAdminWithGoogle,
  loginWithSiteCredentials,
  logoutSiteSession,
  saveDsrCloud,
  saveProductCloud,
  saveSheetWithItemsCloud,
  unlockSheetCloud,
  updateDealerProfile,
  UserRole,
} from './lib/ledgerService';
import {
  AccessLogEntry,
  AppView,
  DealerProfile,
  DsrProfile,
  DsrSheetRecord,
  ProductItem,
  SheetLineEntry,
} from './types/ledger';

function buildInitialLines(
  products: ProductItem[],
  savedItems: SheetLineEntry[] = []
): SheetLineEntry[] {
  const savedMap = new Map(savedItems.map((i) => [i.productId, i]));
  const result: SheetLineEntry[] = [];

  for (const p of products.filter((prod) => prod.active)) {
    const existing = savedMap.get(p.id);
    if (existing) {
      result.push(existing);
      savedMap.delete(p.id);
    } else {
      result.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        packSize: p.packSize,
        pcsPerCtn: p.pcsPerCtn,
        ratePerCtn: p.ratePerCtn,
        outCtn: 0,
        outPcs: 0,
        retCtn: 0,
        retPcs: 0,
        dmgPcs: 0,
        sortOrder: p.sortOrder,
      });
    }
  }

  for (const extra of savedMap.values()) {
    result.push(extra);
  }

  return result.sort((a, b) => a.sortOrder - b.sortOrder);
}

function AppContent() {
  // Server-issued Bearer token held strictly in React state memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('staff');
  const [loggedUsername, setLoggedUsername] = useState<string>('');
  const [loggedEntrantName, setLoggedEntrantName] = useState<string>('');

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [loadingCloud, setLoadingCloud] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncTpOnSave, setSyncTpOnSave] = useState(true);
  const [view, setView] = useState<AppView>('ledger');
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const [accessLogs, setAccessLogs] = useState<AccessLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [dealer, setDealer] = useState<DealerProfile>({
    uid: 'dealer-admin',
    displayName: ADMIN_NAME,
    email: OWNER_ADMIN_EMAIL,
    ...DEFAULT_DEALER_INFO,
  });

  const [products, setProducts] = useState<ProductItem[]>([]);

  const [dsrs, setDsrs] = useState<DsrProfile[]>(() =>
    DEFAULT_DSRS.map((d) => ({ ...d, ownerId: 'dealer-admin' }))
  );

  const [sheets, setSheets] = useState<DsrSheetRecord[]>([]);
  const [isNewSheet, setIsNewSheet] = useState(true);

  const [sheetMeta, setSheetMeta] = useState<DsrSheetRecord>(() => {
    const today = getTodayIsoDate();
    const firstDsr = DEFAULT_DSRS[0];
    return {
      id: sanitizeId(`sheet-${today}-${Date.now()}`),
      ownerId: 'dealer-admin',
      date: today,
      dsrId: firstDsr.id,
      dsrName: firstDsr.name,
      routeName: firstDsr.defaultRoute,
      memoNo: generateMemoNo(today, firstDsr.name),
      previousDue: firstDsr.openingDue,
      netSalesTotal: 0,
      discountTotal: 0,
      expenseTotal: 0,
      expenseNote: '',
      cashReceived: 0,
      digitalReceived: 0,
      closingDue: firstDsr.openingDue,
      status: 'open',
      notes: '',
      itemCount: 0,
    };
  });

  const [rawLines, setRawLines] = useState<SheetLineEntry[]>([]);

  const isAdmin = userRole === 'admin';

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const hydrateWorkspace = useCallback(
    async (token: string) => {
      setLoadingCloud(true);
      try {
        const data = await fetchBootstrapWorkspace(token);
        setUserRole(data.role);
        setDealer(data.dealer);
        setProducts(data.products);
        setDsrs(data.dsrs);
        setSheets(data.sheets);
        setAccessLogs(data.accessLogs);
        setRawLines(buildInitialLines(data.products));

        if (data.dsrs.length > 0) {
          setSheetMeta((prev) => {
            const matched = data.dsrs.find((d) => d.id === prev.dsrId) || data.dsrs[0];
            return {
              ...prev,
              ownerId: 'dealer-admin',
              dsrId: matched.id,
              dsrName: matched.name,
              routeName: prev.routeName || matched.defaultRoute,
            };
          });
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'ডাটা লোড করতে সমস্যা হয়েছে।', 'err');
      } finally {
        setLoadingCloud(false);
      }
    },
    [notify]
  );

  const handleLogin = async (username: string, password: string, entrantName: string) => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await loginWithSiteCredentials({ username, password, entrantName });
      setAuthToken(res.token);
      setUserRole(res.role);
      setLoggedUsername(res.username);
      setLoggedEntrantName(res.entrantName);
      await hydrateWorkspace(res.token);
      notify('সফলভাবে লগইন করা হয়েছে।');
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'User name অথবা Password সঠিক নয়।'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const runGoogleAdminVerification = async (): Promise<boolean> => {
    googleProvider.setCustomParameters({
      login_hint: OWNER_ADMIN_EMAIL,
      prompt: 'select_account',
    });
    const cred = await signInWithPopup(auth, googleProvider);
    const signedEmail = (cred.user.email || '').toLowerCase();
    if (!cred.user.emailVerified || signedEmail !== OWNER_ADMIN_EMAIL.toLowerCase()) {
      await signOut(auth);
      throw new Error(
        `শুধুমাত্র ${OWNER_ADMIN_EMAIL} এই Gmail দিয়েই পণ্যের নাম ও দর নির্ধারণ/এডিট করা যাবে।`
      );
    }
    const idToken = await cred.user.getIdToken(true);
    const res = await loginAsAdminWithGoogle(idToken);
    setAuthToken(res.token);
    setUserRole('admin');
    setLoggedUsername(res.username);
    setLoggedEntrantName(res.entrantName);
    await hydrateWorkspace(res.token);
    return true;
  };

  const handleAdminGoogleLogin = async () => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      await runGoogleAdminVerification();
      notify(`অ্যাডমিন (${OWNER_ADMIN_EMAIL}) হিসেবে সফলভাবে লগইন হয়েছে।`);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'অ্যাডমিন Gmail যাচাই সম্পন্ন হয়নি।'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleUpgradeToAdmin = async () => {
    setLoadingCloud(true);
    try {
      await runGoogleAdminVerification();
      notify(`অ্যাডমিন (${OWNER_ADMIN_EMAIL}) যাচাই সফল হয়েছে। এখন পণ্য ও TP দর এডিট করতে পারবেন।`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'অ্যাডমিন Gmail যাচাই সম্পন্ন হয়নি।',
        'err'
      );
    } finally {
      setLoadingCloud(false);
    }
  };

  const handleSignOut = async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setUserRole('staff');
    setLoggedUsername('');
    setLoggedEntrantName('');
    setAccessLogs([]);
    setView('ledger');
    try {
      await signOut(auth);
    } catch {
      // Ignore if not signed into Firebase popup
    }
    if (tokenToRevoke) {
      await logoutSiteSession(tokenToRevoke);
    }
    notify('নিরাপদভাবে লগআউট করা হয়েছে।');
  };

  const loadLogsForAdmin = useCallback(async () => {
    if (!authToken || !isAdmin) return;
    setLoadingLogs(true);
    try {
      const list = await fetchAccessLogsCloud(authToken);
      setAccessLogs(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'প্রবেশ লগ লোড করা যায়নি।', 'err');
    } finally {
      setLoadingLogs(false);
    }
  }, [authToken, isAdmin, notify]);

  const computedLines = useMemo(() => rawLines.map(computeLine), [rawLines]);

  const computedSheet: DsrSheetRecord = useMemo(() => {
    const netSalesTotal =
      Math.round(computedLines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
    const totalPayable = sheetMeta.previousDue + netSalesTotal;
    const totalCredits =
      sheetMeta.discountTotal +
      sheetMeta.expenseTotal +
      sheetMeta.cashReceived +
      sheetMeta.digitalReceived;
    const closingDue = Math.round((totalPayable - totalCredits) * 100) / 100;
    const itemCount = computedLines.filter((l) => l.hasActivity).length;

    return {
      ...sheetMeta,
      netSalesTotal,
      closingDue,
      itemCount,
    };
  }, [computedLines, sheetMeta]);

  const handleSelectDsr = (dsrId: string) => {
    const chosen = dsrs.find((d) => d.id === dsrId);
    if (!chosen) return;
    const latestSheetForDsr = sheets.find((s) => s.dsrId === chosen.id && s.id !== sheetMeta.id);
    const suggestedDue = latestSheetForDsr ? latestSheetForDsr.closingDue : chosen.openingDue;

    setSheetMeta((prev) => ({
      ...prev,
      dsrId: chosen.id,
      dsrName: chosen.name,
      routeName: chosen.defaultRoute,
      previousDue: suggestedDue,
    }));
  };

  const handleUpdateLine = (productId: string, patch: Partial<SheetLineEntry>) => {
    setRawLines((prev) =>
      prev.map((line) => {
        if (line.productId !== productId) return line;
        if (!isAdmin && Object.prototype.hasOwnProperty.call(patch, 'ratePerCtn')) {
          return line;
        }
        return { ...line, ...patch };
      })
    );
  };

  const handleAddQuickCustomLine = (name: string, pcsPerCtn: number, tpRate: number) => {
    if (!isAdmin) {
      notify(`নতুন পণ্য শুধুমাত্র অ্যাডমিন (${OWNER_ADMIN_EMAIL}) যোগ করতে পারবেন।`, 'err');
      return;
    }
    const id = sanitizeId(`custom-${Date.now()}`);
    const ratePerCtn = Math.round(tpRate * pcsPerCtn * 10000) / 10000;
    const newLine: SheetLineEntry = {
      productId: id,
      productName: name,
      category: 'অন্যান্য',
      packSize: 'Custom',
      pcsPerCtn,
      ratePerCtn,
      outCtn: 0,
      outPcs: 0,
      retCtn: 0,
      retPcs: 0,
      dmgPcs: 0,
      sortOrder: rawLines.length + 1,
    };
    setRawLines((prev) => [newLine, ...prev]);
    notify(`"${name}" তালিকায় যোগ করা হয়েছে।`);
  };

  const handleNewSheet = () => {
    const today = getTodayIsoDate();
    const activeDsrs = dsrs.filter((d) => d.active);
    const firstDsr = activeDsrs[0] || dsrs[0];
    const latestForDsr = firstDsr
      ? sheets.find((s) => s.dsrId === firstDsr.id)
      : undefined;

    setIsNewSheet(true);
    setSheetMeta({
      id: sanitizeId(`sheet-${today}-${Date.now()}`),
      ownerId: 'dealer-admin',
      date: today,
      dsrId: firstDsr?.id || 'dsr-1',
      dsrName: firstDsr?.name || 'মোঃ বিজয়',
      routeName: firstDsr?.defaultRoute || '',
      memoNo: generateMemoNo(today, firstDsr?.name || 'মোঃ বিজয়'),
      previousDue: latestForDsr ? latestForDsr.closingDue : firstDsr?.openingDue || 0,
      netSalesTotal: 0,
      discountTotal: 0,
      expenseTotal: 0,
      expenseNote: '',
      cashReceived: 0,
      digitalReceived: 0,
      closingDue: 0,
      status: 'open',
      notes: '',
      itemCount: 0,
    });
    setRawLines(buildInitialLines(products));
    setView('ledger');
  };

  const handleResetQuantities = () => {
    setRawLines((prev) =>
      prev.map((l) => ({
        ...l,
        outCtn: 0,
        outPcs: 0,
        retCtn: 0,
        retPcs: 0,
        dmgPcs: 0,
      }))
    );
    notify('সকল পণ্যের প্রদান ও ফেরত সংখ্যা শূন্য করা হয়েছে।');
  };

  const syncEditedTpToCatalog = async () => {
    if (!authToken || !isAdmin || !syncTpOnSave) return;
    const productMap = new Map(products.map((p) => [p.id, p]));
    const updates: Array<{ id: string; pcsPerCtn: number; tpRate: number }> = [];

    for (const line of computedLines) {
      const matched = productMap.get(line.productId);
      if (!matched) continue;
      const lineTp = Math.round((line.ratePerCtn / Math.max(1, line.pcsPerCtn)) * 10000) / 10000;
      const prodTp =
        Math.round((matched.ratePerCtn / Math.max(1, matched.pcsPerCtn)) * 10000) / 10000;
      if (lineTp !== prodTp) {
        updates.push({ id: matched.id, pcsPerCtn: matched.pcsPerCtn, tpRate: lineTp });
      }
    }

    if (updates.length > 0) {
      await batchUpdateProductRatesCloud(authToken, updates);
      const updateMap = new Map(updates.map((u) => [u.id, u]));
      setProducts((prev) =>
        prev.map((p) => {
          const u = updateMap.get(p.id);
          if (!u) return p;
          return {
            ...p,
            ratePerCtn: Math.round(u.tpRate * p.pcsPerCtn * 10000) / 10000,
            mrpPerPc: u.tpRate,
          };
        })
      );
    }
  };

  const handleSaveSheet = async () => {
    if (!authToken) return;
    if (!computedSheet.dsrName.trim()) {
      notify('অনুগ্রহ করে DSR-এর নাম লিখুন।', 'err');
      return;
    }
    setSaving(true);
    try {
      const sheetToSave: DsrSheetRecord = {
        ...computedSheet,
        dsrName: computedSheet.dsrName.trim(),
        ownerId: 'dealer-admin',
      };

      const res = await saveSheetWithItemsCloud({
        token: authToken,
        sheet: sheetToSave,
        lines: computedLines,
      });

      await syncEditedTpToCatalog();

      setIsNewSheet(false);
      setSheets((prev) => {
        const filtered = prev.filter((s) => s.id !== res.sheet.id);
        return [res.sheet, ...filtered].sort(
          (a, b) => b.date.localeCompare(a.date) || b.memoNo.localeCompare(a.memoNo)
        );
      });
      notify('হিসাব সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'হিসাব সেভ করা যায়নি।', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleFinalizeSheet = async () => {
    if (!authToken) return;
    setSaving(true);
    try {
      await saveSheetWithItemsCloud({
        token: authToken,
        sheet: { ...computedSheet, ownerId: 'dealer-admin' },
        lines: computedLines,
      });
      setIsNewSheet(false);

      await syncEditedTpToCatalog();
      await finalizeSheetCloud(authToken, computedSheet.id);

      const lockedSheet: DsrSheetRecord = { ...computedSheet, status: 'finalized' };
      setSheetMeta(lockedSheet);
      setSheets((prev) => prev.map((s) => (s.id === lockedSheet.id ? lockedSheet : s)));
      notify('হিসাবটি চূড়ান্তভাবে লক করা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'হিসাব লক করা যায়নি।', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlockSheet = async () => {
    if (!authToken || !isAdmin) return;
    setSaving(true);
    try {
      await unlockSheetCloud(authToken, computedSheet.id);
      const unlocked: DsrSheetRecord = { ...computedSheet, status: 'open' };
      setSheetMeta(unlocked);
      setSheets((prev) => prev.map((s) => (s.id === unlocked.id ? unlocked : s)));
      notify('অ্যাডমিন কন্ট্রোল দিয়ে শীট আনলক করা হয়েছে। এখন এডিট করতে পারবেন।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'শীট আনলক করা যায়নি।', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSheet = async (sheet: DsrSheetRecord) => {
    if (!authToken) return;
    setSheetMeta(sheet);
    setIsNewSheet(false);
    try {
      const items = await fetchSheetItems(authToken, sheet.id);
      setRawLines(buildInitialLines(products, items));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'শীটের পণ্য লোড হয়নি।', 'err');
    }
    setView('ledger');
  };

  const handleDeleteSheet = async (sheetId: string) => {
    if (!authToken) return;
    try {
      await deleteSheetCloud(authToken, sheetId);
      setSheets((prev) => prev.filter((s) => s.id !== sheetId));
      if (sheetMeta.id === sheetId) {
        handleNewSheet();
      }
      notify('হিসাবটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'মুছে ফেলা যায়নি।', 'err');
    }
  };

  const handleSaveProduct = async (item: ProductItem, isNew: boolean) => {
    if (!authToken || !isAdmin) return;
    try {
      const saved = await saveProductCloud(authToken, item, isNew);
      setProducts((prev) =>
        isNew ? [...prev, saved] : prev.map((p) => (p.id === saved.id ? saved : p))
      );
      setRawLines((prev) => {
        if (isNew) {
          return [
            ...prev,
            {
              productId: saved.id,
              productName: saved.name,
              category: saved.category,
              packSize: saved.packSize,
              pcsPerCtn: saved.pcsPerCtn,
              ratePerCtn: saved.ratePerCtn,
              outCtn: 0,
              outPcs: 0,
              retCtn: 0,
              retPcs: 0,
              dmgPcs: 0,
              sortOrder: saved.sortOrder,
            },
          ];
        }
        return prev.map((l) =>
          l.productId === saved.id
            ? {
                ...l,
                productName: saved.name,
                category: saved.category,
                packSize: saved.packSize,
                pcsPerCtn: saved.pcsPerCtn,
                ratePerCtn: saved.ratePerCtn,
              }
            : l
        );
      });
      notify('পণ্য ও TP দর আপডেট করা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'পণ্য সংরক্ষণ ব্যর্থ হয়েছে।', 'err');
    }
  };

  const handleBatchSaveTpRates = async (
    updates: Array<{ id: string; pcsPerCtn: number; tpRate: number }>
  ) => {
    if (!authToken || !isAdmin || updates.length === 0) return;
    try {
      await batchUpdateProductRatesCloud(authToken, updates);
      const updateMap = new Map(updates.map((u) => [u.id, u]));

      setProducts((prev) =>
        prev.map((p) => {
          const u = updateMap.get(p.id);
          if (!u) return p;
          return {
            ...p,
            ratePerCtn: Math.round(u.tpRate * p.pcsPerCtn * 10000) / 10000,
            mrpPerPc: u.tpRate,
          };
        })
      );

      setRawLines((prev) =>
        prev.map((l) => {
          const u = updateMap.get(l.productId);
          if (!u) return l;
          return {
            ...l,
            ratePerCtn: Math.round(u.tpRate * l.pcsPerCtn * 10000) / 10000,
          };
        })
      );

      notify(`${updates.length}টি পণ্যের TP দর সফলভাবে আপডেট হয়েছে।`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'TP দর আপডেট ব্যর্থ হয়েছে।', 'err');
    }
  };

  const handleClearAllRates = async () => {
    if (!authToken || !isAdmin) return;
    try {
      await clearAllProductRatesCloud(authToken);
      setProducts((prev) => prev.map((p) => ({ ...p, ratePerCtn: 0, mrpPerPc: 0 })));
      setRawLines((prev) => prev.map((l) => ({ ...l, ratePerCtn: 0 })));
      notify('সকল পণ্যের TP দর খালি (০) করা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'TP দর খালি করা যায়নি।', 'err');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!authToken || !isAdmin) return;
    try {
      await deleteProductCloud(authToken, productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setRawLines((prev) => prev.filter((l) => l.productId !== productId));
      notify('পণ্য তালিকা থেকে মুছে ফেলা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'পণ্য মোছা যায়নি।', 'err');
    }
  };

  const handleSaveDealer = async (nextDealer: DealerProfile) => {
    if (!authToken || !isAdmin) return;
    try {
      const updated = await updateDealerProfile(authToken, nextDealer);
      setDealer(updated);
      notify('ডিলার পয়েন্ট তথ্য সেভ হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ডিলার তথ্য সেভ হয়নি।', 'err');
    }
  };

  const handleSaveDsr = async (dsr: DsrProfile, isNew: boolean) => {
    if (!authToken || !isAdmin) return;
    try {
      const saved = await saveDsrCloud(authToken, dsr, isNew);
      setDsrs((prev) => (isNew ? [...prev, saved] : prev.map((d) => (d.id === saved.id ? saved : d))));
      notify('DSR তথ্য সংরক্ষিত হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'DSR তথ্য সেভ হয়নি।', 'err');
    }
  };

  const handleDeleteDsr = async (dsrId: string) => {
    if (!authToken || !isAdmin) return;
    try {
      await deleteDsrCloud(authToken, dsrId);
      setDsrs((prev) => prev.filter((d) => d.id !== dsrId));
      notify('DSR তালিকা থেকে মুছে ফেলা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'DSR মোছা যায়নি।', 'err');
    }
  };

  const handleDeleteAccessLog = async (logId: string) => {
    if (!authToken || !isAdmin) return;
    try {
      await deleteAccessLogCloud(authToken, logId);
      setAccessLogs((prev) => prev.filter((l) => l.id !== logId));
      notify('প্রবেশ লগ মুছে ফেলা হয়েছে।');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'লগ মোছা যায়নি।', 'err');
    }
  };

  if (!authToken) {
    return (
      <LoginGate
        loading={loginLoading || loadingCloud}
        errorMessage={loginError}
        onLogin={handleLogin}
        onAdminGoogleLogin={handleAdminGoogleLogin}
      />
    );
  }

  const navItems: { id: AppView; label: string }[] = [
    { id: 'ledger', label: 'দৈনিক হিসাব' },
    { id: 'history', label: 'ইতিহাস' },
    { id: 'catalog', label: 'পণ্য ও TP দর' },
    { id: 'dsrs', label: 'DSR ও সেটিংস' },
    ...(isAdmin
      ? [{ id: 'admin_logs' as AppView, label: `প্রবেশ লগ (${accessLogs.length})` }]
      : []),
  ];

  void isNewSheet;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="no-print bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('ledger')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PRAN ডেইরি ও UHT
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  if (item.id === 'admin_logs' && isAdmin) {
                    void loadLogsForAdmin();
                  }
                }}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  view === item.id
                    ? 'border-emerald-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              লগআউট
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="no-print flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Dealer Context & Admin Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-800">{dealer.dealerPointName}</span>
            <span aria-hidden="true">·</span>
            <span>প্রোঃ {dealer.ownerName}</span>
            {dealer.phone && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{dealer.phone}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span className="font-semibold text-emerald-800">
                  অ্যাডমিন যাচাইকৃত ({OWNER_ADMIN_EMAIL})
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setView('admin_logs');
                    void loadLogsForAdmin();
                  }}
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  প্রবেশ লগ ({accessLogs.length})
                </button>
                <span aria-hidden="true">·</span>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleUpgradeToAdmin}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  অ্যাডমিন যাচাই ({OWNER_ADMIN_EMAIL})
                </button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <UserCheck className="w-3.5 h-3.5 text-slate-500" />
            <span>{loggedEntrantName || loggedUsername}</span>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
              toast.kind === 'err'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline ml-4 shrink-0"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {view === 'ledger' && (
          <LedgerWorkspace
            sheet={computedSheet}
            dsrs={dsrs}
            lines={computedLines}
            saving={saving}
            isSignedIn={Boolean(authToken)}
            isAdmin={isAdmin}
            syncTpOnSave={syncTpOnSave}
            onToggleSyncTpOnSave={setSyncTpOnSave}
            onUpdateSheetMeta={(patch) => setSheetMeta((prev) => ({ ...prev, ...patch }))}
            onSelectDsr={handleSelectDsr}
            onUpdateLine={handleUpdateLine}
            onAddQuickCustomLine={handleAddQuickCustomLine}
            onSaveSheet={handleSaveSheet}
            onFinalizeSheet={handleFinalizeSheet}
            onUnlockSheet={handleUnlockSheet}
            onNewSheet={handleNewSheet}
            onResetQuantities={handleResetQuantities}
            onOpenPrintPreview={() => setShowPrintPreview(true)}
          />
        )}

        {view === 'history' && (
          <HistoryView
            sheets={sheets}
            dsrs={dsrs}
            loading={loadingCloud}
            isAdmin={isAdmin}
            onOpenSheet={handleOpenSheet}
            onDeleteSheet={handleDeleteSheet}
            onStartNewSheet={handleNewSheet}
          />
        )}

        {view === 'catalog' && (
          <CatalogManager
            products={products}
            ownerId="dealer-admin"
            isAdmin={isAdmin}
            onVerifyAdmin={handleUpgradeToAdmin}
            onSaveProduct={handleSaveProduct}
            onBatchSaveTpRates={handleBatchSaveTpRates}
            onClearAllRates={handleClearAllRates}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {view === 'dsrs' && (
          <DsrManager
            dealer={dealer}
            dsrs={dsrs}
            ownerId="dealer-admin"
            isAdmin={isAdmin}
            onVerifyAdmin={handleUpgradeToAdmin}
            onSaveDealer={handleSaveDealer}
            onSaveDsr={handleSaveDsr}
            onDeleteDsr={handleDeleteDsr}
          />
        )}

        {view === 'admin_logs' && isAdmin && (
          <AdminAccessMonitor
            logs={accessLogs}
            loading={loadingLogs}
            onRefresh={loadLogsForAdmin}
            onDeleteLog={handleDeleteAccessLog}
          />
        )}
      </main>

      {/* Clean Admin Support Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 sm:px-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            অ্যাপ্লিকেশন অ্যাডমিন: <strong className="text-slate-900">{ADMIN_NAME}</strong>
          </span>
          <a
            href={`mailto:${OWNER_ADMIN_EMAIL}?subject=${encodeURIComponent(
              'PRAN DSR অ্যাপ্লিকেশন সহায়তা'
            )}`}
            className="inline-flex items-center gap-1.5 text-emerald-700 font-medium hover:underline"
          >
            <Mail className="w-3.5 h-3.5" />
            যেকোনো সাহায্যের জন্য যোগাযোগ করুন: {OWNER_ADMIN_EMAIL}
          </a>
        </div>
      </footer>

      {/* A4 Print Memo (Hidden on screen, visible on print or preview) */}
      <PrintMemo
        dealer={dealer}
        sheet={computedSheet}
        lines={computedLines}
        showPreviewModal={showPrintPreview}
        onClosePreview={() => setShowPrintPreview(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
