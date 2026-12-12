import {
  AccessLogEntry,
  ComputedSheetLine,
  DealerProfile,
  DsrProfile,
  DsrSheetRecord,
  ProductItem,
  SheetLineEntry,
} from '../types/ledger';

export type UserRole = 'staff' | 'admin';

async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
  }
  return data;
}

export interface AuthResponsePayload {
  token: string;
  role: UserRole;
  username: string;
  email: string;
  entrantName: string;
  adminName: string;
}

export async function loginWithSiteCredentials(params: {
  username: string;
  password: string;
  entrantName?: string;
}): Promise<AuthResponsePayload> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: params,
  });
}

export async function loginAsAdminWithGoogle(idToken: string): Promise<AuthResponsePayload> {
  return apiRequest('/api/auth/admin-google', {
    method: 'POST',
    body: { idToken },
  });
}

export async function logoutSiteSession(token: string): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', {
      method: 'POST',
      token,
    });
  } catch {
    // Best-effort logout notification
  }
}

export async function fetchBootstrapWorkspace(token: string): Promise<{
  role: UserRole;
  dealer: DealerProfile;
  products: ProductItem[];
  dsrs: DsrProfile[];
  sheets: DsrSheetRecord[];
  accessLogs: AccessLogEntry[];
}> {
  return apiRequest('/api/ledger/bootstrap', { token });
}

export async function updateDealerProfile(
  token: string,
  profile: DealerProfile
): Promise<DealerProfile> {
  const res = await apiRequest<{ dealer: DealerProfile }>('/api/ledger/dealer', {
    method: 'PUT',
    token,
    body: profile,
  });
  return res.dealer;
}

export async function saveProductCloud(
  token: string,
  item: ProductItem,
  isNew: boolean
): Promise<ProductItem> {
  if (isNew) {
    const res = await apiRequest<{ item: ProductItem }>('/api/ledger/products', {
      method: 'POST',
      token,
      body: item,
    });
    return res.item;
  }
  const res = await apiRequest<{ item: ProductItem }>(
    `/api/ledger/products/${encodeURIComponent(item.id)}`,
    {
      method: 'PUT',
      token,
      body: item,
    }
  );
  return res.item;
}

export async function batchUpdateProductRatesCloud(
  token: string,
  updates: Array<{ id: string; pcsPerCtn: number; tpRate: number }>
): Promise<void> {
  if (updates.length === 0) return;
  await apiRequest('/api/ledger/products/batch-tp', {
    method: 'POST',
    token,
    body: { updates },
  });
}

export async function clearAllProductRatesCloud(token: string): Promise<void> {
  await apiRequest('/api/ledger/products/clear-tp', {
    method: 'POST',
    token,
  });
}

export async function deleteProductCloud(token: string, productId: string): Promise<void> {
  await apiRequest(`/api/ledger/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function saveDsrCloud(
  token: string,
  dsr: DsrProfile,
  isNew: boolean
): Promise<DsrProfile> {
  if (isNew) {
    const res = await apiRequest<{ item: DsrProfile }>('/api/ledger/dsrs', {
      method: 'POST',
      token,
      body: dsr,
    });
    return res.item;
  }
  const res = await apiRequest<{ item: DsrProfile }>(
    `/api/ledger/dsrs/${encodeURIComponent(dsr.id)}`,
    {
      method: 'PUT',
      token,
      body: dsr,
    }
  );
  return res.item;
}

export async function deleteDsrCloud(token: string, dsrId: string): Promise<void> {
  await apiRequest(`/api/ledger/dsrs/${encodeURIComponent(dsrId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function fetchSheetItems(
  token: string,
  sheetId: string
): Promise<SheetLineEntry[]> {
  const res = await apiRequest<{ items: SheetLineEntry[] }>(
    `/api/ledger/sheets/${encodeURIComponent(sheetId)}/items`,
    { token }
  );
  return res.items;
}

export async function saveSheetWithItemsCloud(params: {
  token: string;
  sheet: DsrSheetRecord;
  lines: ComputedSheetLine[];
}): Promise<{ sheet: DsrSheetRecord; savedIds: string[] }> {
  const activeLines = params.lines.filter((l) => l.hasActivity);
  return apiRequest('/api/ledger/sheets', {
    method: 'POST',
    token: params.token,
    body: {
      sheet: params.sheet,
      lines: activeLines,
    },
  });
}

export async function finalizeSheetCloud(token: string, sheetId: string): Promise<void> {
  await apiRequest(`/api/ledger/sheets/${encodeURIComponent(sheetId)}/finalize`, {
    method: 'POST',
    token,
  });
}

export async function unlockSheetCloud(token: string, sheetId: string): Promise<void> {
  await apiRequest(`/api/ledger/sheets/${encodeURIComponent(sheetId)}/unlock`, {
    method: 'POST',
    token,
  });
}

export async function deleteSheetCloud(token: string, sheetId: string): Promise<void> {
  await apiRequest(`/api/ledger/sheets/${encodeURIComponent(sheetId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function fetchAccessLogsCloud(token: string): Promise<AccessLogEntry[]> {
  const res = await apiRequest<{ logs: AccessLogEntry[] }>('/api/ledger/access-logs', {
    token,
  });
  return res.logs;
}

export async function deleteAccessLogCloud(token: string, logId: string): Promise<void> {
  await apiRequest(`/api/ledger/access-logs/${encodeURIComponent(logId)}`, {
    method: 'DELETE',
    token,
  });
}
