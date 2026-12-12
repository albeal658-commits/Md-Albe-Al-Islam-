import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_LOGIN_FAILURES = 15;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;

const ADMIN_EMAIL = 'albeal658@gmail.com';
const GOOGLE_X509_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const TOKEN_SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Precomputed scrypt-SHA256 verifier for default site passcode when SITE_PASSWORD env is unset
const DEFAULT_SITE_USERNAME = 'New Saudi Loha Betan';
const DEFAULT_PASS_SALT = 'pran_dsr_site_salt_2026_v1';
const DEFAULT_PASS_HASH =
  '7c1bfaf08fc9690f1ab22409ac2972b85ef7d2ef7319e8ba188b737730c42e21ed60322fcf653b4f2be2b45279296569f4493747199107cb0de3fa96509fd90c';

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'ledger-store.json');
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

function readFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId?.trim() || 'isometric-surge-h1w5c';
  } catch {
    return 'isometric-surge-h1w5c';
  }
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();

interface StoreDealer {
  uid: string;
  displayName: string;
  email: string;
  dealerPointName: string;
  ownerName: string;
  phone: string;
  address: string;
}

interface StoreDsr {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  defaultRoute: string;
  openingDue: number;
  active: boolean;
}

interface StoreProduct {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  packSize: string;
  pcsPerCtn: number;
  ratePerCtn: number;
  mrpPerPc: number;
  sortOrder: number;
  active: boolean;
}

interface StoreSheet {
  id: string;
  ownerId: string;
  date: string;
  dsrId: string;
  dsrName: string;
  routeName: string;
  memoNo: string;
  previousDue: number;
  netSalesTotal: number;
  discountTotal: number;
  expenseTotal: number;
  expenseNote: string;
  cashReceived: number;
  digitalReceived: number;
  closingDue: number;
  status: 'open' | 'finalized';
  notes: string;
  itemCount: number;
  updatedAtLabel?: string;
}

interface StoreSheetLine {
  productId: string;
  productName: string;
  category: string;
  packSize: string;
  pcsPerCtn: number;
  ratePerCtn: number;
  outCtn: number;
  outPcs: number;
  retCtn: number;
  retPcs: number;
  dmgPcs: number;
  sortOrder: number;
}

interface StoreAccessLog {
  id: string;
  uid: string;
  authMethod: 'username_password' | 'phone_otp' | 'gmail_otp' | 'google_gmail';
  contact: string;
  phone: string;
  email: string;
  displayName: string;
  deviceInfo: string;
  loggedInAtIso: string;
}

interface LedgerStoreData {
  catalogResetForAdminOnly?: boolean;
  dealer: StoreDealer;
  products: StoreProduct[];
  dsrs: StoreDsr[];
  sheets: StoreSheet[];
  sheetItems: Record<string, StoreSheetLine[]>;
  accessLogs: StoreAccessLog[];
}

interface VerifiedTokenPayload {
  jti: string;
  username: string;
  email: string;
  role: 'staff' | 'admin';
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authSession?: VerifiedTokenPayload;
}

const revokedTokenIds = new Set<string>();
const failedLoginBuckets = new Map<string, { count: number; resetAt: number }>();

let cachedGoogleCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }
  const res = await fetch(GOOGLE_X509_CERTS_URL);
  if (!res.ok) {
    throw new Error('Google verification certificates could not be loaded.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;
  cachedGoogleCerts = certs;
  certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return certs;
}

interface FirebaseDecodedClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  aud?: string;
  iss?: string;
  exp?: number;
  iat?: number;
}

async function verifyFirebaseIdToken(idToken: string): Promise<FirebaseDecodedClaims> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('অবৈধ টোকেন ফরম্যাট।');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('টোকেন স্বাক্ষর পদ্ধতি সঠিক নয়।');
  }

  const certs = await fetchGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('যাচাইকরণ কী পাওয়া যায়নি।');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Google টোকেন স্বাক্ষর যাচাই ব্যর্থ হয়েছে।');
  }

  const claims = JSON.parse(
    Buffer.from(payloadB64, 'base64url').toString('utf8')
  ) as FirebaseDecodedClaims;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== expectedIssuer ||
    !claims.sub ||
    typeof claims.exp !== 'number' ||
    claims.exp <= nowSec ||
    typeof claims.iat !== 'number' ||
    claims.iat > nowSec + 120
  ) {
    throw new Error('লগইন টোকেনের মেয়াদ শেষ বা প্রকল্প মিলছে না।');
  }

  return claims;
}

function clampStr(val: unknown, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function safeId(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned.slice(0, 128) || `id-${Date.now()}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifySiteCredentials(inputUser: string, inputPass: string): boolean {
  const expectedUsername = process.env.SITE_USERNAME?.trim() || DEFAULT_SITE_USERNAME;
  const userMatches = safeEqualHex(
    sha256Hex(inputUser.trim()),
    sha256Hex(expectedUsername)
  );
  if (!userMatches) {
    return false;
  }

  const envPassword = process.env.SITE_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    return safeEqualHex(sha256Hex(inputPass), sha256Hex(envPassword));
  }

  const derivedHex = crypto
    .scryptSync(inputPass, DEFAULT_PASS_SALT, 64)
    .toString('hex');
  return safeEqualHex(derivedHex, DEFAULT_PASS_HASH);
}

function createSessionToken(params: {
  username: string;
  email: string;
  role: 'staff' | 'admin';
}): string {
  const payloadObj: VerifiedTokenPayload = {
    jti: crypto.randomUUID(),
    username: params.username,
    email: params.email,
    role: params.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): VerifiedTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as VerifiedTokenPayload;
    if (!decoded || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    if (revokedTokenIds.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function createDefaultStore(): LedgerStoreData {
  return {
    catalogResetForAdminOnly: true,
    dealer: {
      uid: 'dealer-admin',
      displayName: 'MD Albe',
      email: ADMIN_EMAIL,
      dealerPointName: 'PRAN UHT ও ডেইরি ডিলার পয়েন্ট',
      ownerName: 'MD Albe',
      phone: '',
      address: '',
    },
    products: [],
    dsrs: [
      {
        id: 'dsr-1',
        ownerId: 'dealer-admin',
        name: 'মোঃ বিজয়',
        phone: '',
        defaultRoute: 'মেইন বাজার ও স্টেশন রোড',
        openingDue: 0,
        active: true,
      },
    ],
    sheets: [],
    sheetItems: {},
    accessLogs: [],
  };
}

function ensureStoreLoaded(): LedgerStoreData {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createDefaultStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerStoreData>;
    const defaults = createDefaultStore();
    let dsrs = Array.isArray(parsed.dsrs) ? parsed.dsrs : [];
    const legacyNames = new Set(['মোঃ রাকিব হোসেন', 'মোঃ সুমন মিয়া', 'মোঃ আরিফ ইসলাম']);
    const hasLegacyDefaults = dsrs.some((d) => legacyNames.has(d.name));
    let sheets = Array.isArray(parsed.sheets) ? parsed.sheets : [];

    let restoredDefaultDsr = false;
    if (hasLegacyDefaults) {
      dsrs = defaults.dsrs;
      sheets = sheets.map((s) =>
        legacyNames.has(s.dsrName) ? { ...s, dsrId: 'dsr-1', dsrName: 'মোঃ বিজয়' } : s
      );
    } else if (dsrs.length === 0 && sheets.length === 0) {
      dsrs = defaults.dsrs;
      restoredDefaultDsr = true;
    }

    // One-time wipe of preset 225 catalog items so only Admin MD Albe defines products & rates
    const needsCatalogWipe = parsed.catalogResetForAdminOnly !== true;
    const products = needsCatalogWipe
      ? []
      : Array.isArray(parsed.products)
      ? parsed.products
      : [];

    const loaded: LedgerStoreData = {
      catalogResetForAdminOnly: true,
      dealer: parsed.dealer ?? defaults.dealer,
      products,
      dsrs,
      sheets,
      sheetItems: parsed.sheetItems && typeof parsed.sheetItems === 'object' ? parsed.sheetItems : {},
      accessLogs: Array.isArray(parsed.accessLogs) ? parsed.accessLogs : [],
    };
    if (hasLegacyDefaults || needsCatalogWipe || restoredDefaultDsr) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(loaded), 'utf8');
    }
    return loaded;
  } catch {
    return createDefaultStore();
  }
}

let store: LedgerStoreData = ensureStoreLoaded();
let writeChain: Promise<void> = Promise.resolve();

function persistStore(): Promise<void> {
  const snapshot = JSON.stringify(store);
  writeChain = writeChain.then(async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    await fs.promises.writeFile(tmpPath, snapshot, 'utf8');
    await fs.promises.rename(tmpPath, STORE_PATH);
  });
  return writeChain;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    res.status(401).json({ error: 'লগইন সেশন পাওয়া যায়নি। অনুগ্রহ করে পুনরায় প্রবেশ করুন।' });
    return;
  }
  const verified = verifySessionToken(match[1]);
  if (!verified) {
    res.status(401).json({ error: 'আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  req.authSession = verified;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (
    !req.authSession ||
    req.authSession.role !== 'admin' ||
    req.authSession.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
  ) {
    res.status(403).json({
      error: `এই কাজটি শুধুমাত্র অ্যাডমিন (${ADMIN_EMAIL}) করতে পারবেন।`,
    });
    return;
  }
  next();
}

function getClientKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : req.ip;
  return String(ip || 'unknown').trim();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({
      authMode: 'username_password_and_admin_gmail',
      adminName: 'MD Albe',
      supportEmail: ADMIN_EMAIL,
    });
  });

  // General User / Staff login with Site Username & Password (read-only catalog/rates)
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const now = Date.now();
    const bucket = failedLoginBuckets.get(clientKey);
    if (bucket && bucket.resetAt > now && bucket.count >= MAX_LOGIN_FAILURES) {
      res.status(429).json({
        error: 'অনেকবার ভুল তথ্য দেওয়া হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const entrantName = clampStr(req.body?.entrantName, 100);

    if (!rawUsername.trim() || !rawPassword) {
      res.status(400).json({ error: 'অনুগ্রহ করে User name এবং Password উভয়ই লিখুন।' });
      return;
    }

    if (!verifySiteCredentials(rawUsername, rawPassword)) {
      const nextBucket =
        bucket && bucket.resetAt > now
          ? { count: bucket.count + 1, resetAt: bucket.resetAt }
          : { count: 1, resetAt: now + LOGIN_WINDOW_MS };
      failedLoginBuckets.set(clientKey, nextBucket);
      res.status(401).json({
        error: 'User name অথবা Password সঠিক নয়। সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।',
      });
      return;
    }

    failedLoginBuckets.delete(clientKey);

    const expectedUser = process.env.SITE_USERNAME?.trim() || DEFAULT_SITE_USERNAME;
    const token = createSessionToken({
      username: expectedUser,
      email: '',
      role: 'staff',
    });

    const logEntry: StoreAccessLog = {
      id: safeId(`log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`),
      uid: 'site-user',
      authMethod: 'username_password',
      contact: expectedUser,
      phone: '',
      email: '',
      displayName: entrantName || expectedUser,
      deviceInfo: clampStr(req.headers['user-agent'] || 'Web', 200),
      loggedInAtIso: new Date().toISOString(),
    };
    store.accessLogs = [logEntry, ...store.accessLogs].slice(0, 300);
    await persistStore();

    res.json({
      ok: true,
      token,
      role: 'staff',
      username: expectedUser,
      email: '',
      entrantName: logEntry.displayName,
      adminName: 'MD Albe',
    });
  });

  // Strict Admin login exclusively for verified albeal658@gmail.com
  app.post('/api/auth/admin-google', async (req: Request, res: Response) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Google যাচাইকরণ টোকেন পাওয়া যায়নি।' });
      return;
    }

    try {
      const claims = await verifyFirebaseIdToken(idToken);
      const email = String(claims.email || '').toLowerCase();
      if (!claims.email_verified || email !== ADMIN_EMAIL.toLowerCase()) {
        res.status(403).json({
          error: `শুধুমাত্র ${ADMIN_EMAIL} এই Gmail দিয়েই পণ্যের নাম ও দর নির্ধারণ/এডিট করা যাবে। অন্য কোনো Gmail অনুমোদিত নয়।`,
        });
        return;
      }

      const token = createSessionToken({
        username: 'MD Albe',
        email,
        role: 'admin',
      });

      const logEntry: StoreAccessLog = {
        id: safeId(`log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`),
        uid: safeId(claims.sub),
        authMethod: 'google_gmail',
        contact: email,
        phone: '',
        email,
        displayName: clampStr(claims.name || 'MD Albe', 100),
        deviceInfo: clampStr(req.headers['user-agent'] || 'Web', 200),
        loggedInAtIso: new Date().toISOString(),
      };
      store.accessLogs = [logEntry, ...store.accessLogs].slice(0, 300);
      await persistStore();

      res.json({
        ok: true,
        token,
        role: 'admin',
        username: 'MD Albe',
        email,
        entrantName: logEntry.displayName,
        adminName: 'MD Albe',
      });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Google অ্যাকাউন্ট যাচাই ব্যর্থ হয়েছে।',
      });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const header = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (match) {
      const verified = verifySessionToken(match[1]);
      if (verified) {
        revokedTokenIds.add(verified.jti);
        if (revokedTokenIds.size > 5000) {
          revokedTokenIds.clear();
        }
      }
    }
    res.json({ ok: true });
  });

  // Ledger Data APIs
  app.get('/api/ledger/bootstrap', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const isAdmin = req.authSession?.role === 'admin';
    res.json({
      role: req.authSession?.role ?? 'staff',
      dealer: store.dealer,
      products: [...store.products].sort((a, b) => a.sortOrder - b.sortOrder),
      dsrs: store.dsrs,
      sheets: [...store.sheets].sort(
        (a, b) => b.date.localeCompare(a.date) || b.memoNo.localeCompare(a.memoNo)
      ),
      accessLogs: isAdmin ? store.accessLogs : [],
    });
  });

  // Admin-only: Dealer Settings
  app.put('/api/ledger/dealer', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<StoreDealer>;
    store.dealer = {
      uid: 'dealer-admin',
      displayName: clampStr(body.displayName || body.ownerName || 'MD Albe', 120),
      email: clampStr(body.email ?? store.dealer.email, 160),
      dealerPointName: clampStr(
        body.dealerPointName || 'PRAN UHT ও ডেইরি ডিলার পয়েন্ট',
        160
      ),
      ownerName: clampStr(body.ownerName || 'MD Albe', 120),
      phone: clampStr(body.phone, 30),
      address: clampStr(body.address, 200),
    };
    await persistStore();
    res.json({ dealer: store.dealer });
  });

  // Admin-only: Product & TP Rate Management (albeal658@gmail.com only)
  app.post('/api/ledger/products', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const p = req.body as Partial<StoreProduct>;
    const id = safeId(p.id || `prod-${Date.now()}`);
    const item: StoreProduct = {
      id,
      ownerId: 'dealer-admin',
      name: clampStr(p.name, 150) || 'নতুন পণ্য',
      category: clampStr(p.category, 60) || 'অন্যান্য',
      packSize: clampStr(p.packSize, 40),
      pcsPerCtn: clampNum(p.pcsPerCtn, 1, 1000),
      ratePerCtn: clampNum(p.ratePerCtn, 0, 1000000),
      mrpPerPc: clampNum(p.mrpPerPc, 0, 100000),
      sortOrder: clampNum(p.sortOrder, 0, 100000),
      active: Boolean(p.active ?? true),
    };
    store.products = [...store.products.filter((x) => x.id !== id), item].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );
    await persistStore();
    res.json({ item });
  });

  app.put('/api/ledger/products/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = safeId(req.params.id);
    const p = req.body as Partial<StoreProduct>;
    const idx = store.products.findIndex((x) => x.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'পণ্যটি পাওয়া যায়নি।' });
      return;
    }
    const updated: StoreProduct = {
      ...store.products[idx],
      name: clampStr(p.name ?? store.products[idx].name, 150),
      category: clampStr(p.category ?? store.products[idx].category, 60),
      packSize: clampStr(p.packSize ?? store.products[idx].packSize, 40),
      pcsPerCtn: clampNum(p.pcsPerCtn ?? store.products[idx].pcsPerCtn, 1, 1000),
      ratePerCtn: clampNum(p.ratePerCtn ?? store.products[idx].ratePerCtn, 0, 1000000),
      mrpPerPc: clampNum(p.mrpPerPc ?? store.products[idx].mrpPerPc, 0, 100000),
      sortOrder: clampNum(p.sortOrder ?? store.products[idx].sortOrder, 0, 100000),
      active: typeof p.active === 'boolean' ? p.active : store.products[idx].active,
    };
    store.products[idx] = updated;
    await persistStore();
    res.json({ item: updated });
  });

  app.post('/api/ledger/products/batch-tp', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const updates = Array.isArray(req.body?.updates)
      ? (req.body.updates as Array<{ id: string; pcsPerCtn: number; tpRate: number }>)
      : [];
    const updateMap = new Map(updates.map((u) => [safeId(u.id), u]));

    store.products = store.products.map((prod) => {
      const u = updateMap.get(prod.id);
      if (!u) return prod;
      const pcs = clampNum(u.pcsPerCtn || prod.pcsPerCtn, 1, 1000);
      const tp = clampNum(u.tpRate, 0, 100000);
      return {
        ...prod,
        ratePerCtn: clampNum(Math.round(tp * pcs * 10000) / 10000, 0, 1000000),
        mrpPerPc: tp,
      };
    });
    await persistStore();
    res.json({ ok: true });
  });

  app.post('/api/ledger/products/clear-tp', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    store.products = store.products.map((p) => ({
      ...p,
      ratePerCtn: 0,
      mrpPerPc: 0,
    }));
    await persistStore();
    res.json({ ok: true });
  });

  app.delete('/api/ledger/products/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = safeId(req.params.id);
    store.products = store.products.filter((p) => p.id !== id);
    await persistStore();
    res.json({ ok: true });
  });

  // DSR Roster (Admin manages DSR defaults, Staff can pick or type DSR name on sheets)
  app.post('/api/ledger/dsrs', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const d = req.body as Partial<StoreDsr>;
    const id = safeId(d.id || `dsr-${Date.now()}`);
    const item: StoreDsr = {
      id,
      ownerId: 'dealer-admin',
      name: clampStr(d.name, 100) || 'DSR',
      phone: clampStr(d.phone, 30),
      defaultRoute: clampStr(d.defaultRoute, 120),
      openingDue: clampNum(d.openingDue, -10000000, 100000000),
      active: Boolean(d.active ?? true),
    };
    store.dsrs = [...store.dsrs.filter((x) => x.id !== id), item];
    await persistStore();
    res.json({ item });
  });

  app.put('/api/ledger/dsrs/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = safeId(req.params.id);
    const d = req.body as Partial<StoreDsr>;
    const idx = store.dsrs.findIndex((x) => x.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'DSR পাওয়া যায়নি।' });
      return;
    }
    const updated: StoreDsr = {
      ...store.dsrs[idx],
      name: clampStr(d.name ?? store.dsrs[idx].name, 100) || 'DSR',
      phone: clampStr(d.phone ?? store.dsrs[idx].phone, 30),
      defaultRoute: clampStr(d.defaultRoute ?? store.dsrs[idx].defaultRoute, 120),
      openingDue: clampNum(d.openingDue ?? store.dsrs[idx].openingDue, -10000000, 100000000),
      active: typeof d.active === 'boolean' ? d.active : store.dsrs[idx].active,
    };
    store.dsrs[idx] = updated;
    await persistStore();
    res.json({ item: updated });
  });

  app.delete('/api/ledger/dsrs/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = safeId(req.params.id);
    store.dsrs = store.dsrs.filter((d) => d.id !== id);
    await persistStore();
    res.json({ ok: true });
  });

  app.get('/api/ledger/sheets/:sheetId/items', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const sheetId = safeId(req.params.sheetId);
    const items = store.sheetItems[sheetId] ?? [];
    res.json({ items: [...items].sort((a, b) => a.sortOrder - b.sortOrder) });
  });

  app.post('/api/ledger/sheets', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const sheet = req.body?.sheet as Partial<StoreSheet> | undefined;
    const lines = Array.isArray(req.body?.lines) ? (req.body.lines as StoreSheetLine[]) : [];
    if (!sheet) {
      res.status(400).json({ error: 'শীটের তথ্য পাওয়া যায়নি।' });
      return;
    }

    const isAdmin = req.authSession?.role === 'admin';
    const sheetId = safeId(sheet.id || `sheet-${Date.now()}`);
    const existing = store.sheets.find((s) => s.id === sheetId);
    if (existing?.status === 'finalized' && !isAdmin) {
      res.status(403).json({
        error: `লক করা হিসাব শুধুমাত্র অ্যাডমিন (${ADMIN_EMAIL}) পরিবর্তন করতে পারবেন।`,
      });
      return;
    }

    const catalogMap = new Map(store.products.map((p) => [p.id, p]));
    const sanitizedLines: StoreSheetLine[] = [];

    for (const l of lines) {
      const productId = safeId(l.productId);
      const catalogItem = catalogMap.get(productId);

      // Non-admin staff can ONLY use Admin-defined products & Admin-defined TP rates
      if (!isAdmin && !catalogItem) {
        res.status(403).json({
          error: `নতুন পণ্য বা দর শুধুমাত্র অ্যাডমিন (${ADMIN_EMAIL}) নির্ধারণ করতে পারবেন।`,
        });
        return;
      }

      const pcsPerCtn = isAdmin
        ? clampNum(l.pcsPerCtn, 1, 1000)
        : catalogItem!.pcsPerCtn;
      const ratePerCtn = isAdmin
        ? clampNum(l.ratePerCtn, 0, 1000000)
        : catalogItem!.ratePerCtn;

      sanitizedLines.push({
        productId,
        productName: isAdmin ? clampStr(l.productName, 150) : catalogItem!.name,
        category: isAdmin ? clampStr(l.category, 60) : catalogItem!.category,
        packSize: isAdmin ? clampStr(l.packSize, 40) : catalogItem!.packSize,
        pcsPerCtn,
        ratePerCtn,
        outCtn: clampNum(l.outCtn, 0, 100000),
        outPcs: clampNum(l.outPcs, 0, 100000),
        retCtn: clampNum(l.retCtn, 0, 100000),
        retPcs: clampNum(l.retPcs, 0, 100000),
        dmgPcs: clampNum(l.dmgPcs, 0, 100000),
        sortOrder: isAdmin ? clampNum(l.sortOrder, 0, 100000) : catalogItem!.sortOrder,
      });
    }

    // Recompute totals authoritatively on the server
    let computedSales = 0;
    for (const sl of sanitizedLines) {
      const outTotal = sl.outCtn * sl.pcsPerCtn + sl.outPcs;
      const retTotal = sl.retCtn * sl.pcsPerCtn + sl.retPcs;
      const netTotal = outTotal - retTotal - sl.dmgPcs;
      const ratePerPc = sl.ratePerCtn / Math.max(1, sl.pcsPerCtn);
      computedSales += netTotal * ratePerPc;
    }
    const netSalesTotal = Math.round(computedSales * 100) / 100;
    const previousDue = clampNum(sheet.previousDue, -100000000, 100000000);
    const discountTotal = clampNum(sheet.discountTotal, 0, 100000000);
    const expenseTotal = clampNum(sheet.expenseTotal, 0, 100000000);
    const cashReceived = clampNum(sheet.cashReceived, 0, 100000000);
    const digitalReceived = clampNum(sheet.digitalReceived, 0, 100000000);
    const closingDue =
      Math.round(
        (previousDue + netSalesTotal - discountTotal - expenseTotal - cashReceived - digitalReceived) *
          100
      ) / 100;

    const savedSheet: StoreSheet = {
      id: sheetId,
      ownerId: 'dealer-admin',
      date: clampStr(sheet.date, 20),
      dsrId: safeId(sheet.dsrId || 'dsr-custom'),
      dsrName: clampStr(sheet.dsrName, 100) || 'DSR',
      routeName: clampStr(sheet.routeName, 120),
      memoNo: clampStr(sheet.memoNo, 40) || `PRN-${Date.now()}`,
      previousDue,
      netSalesTotal,
      discountTotal,
      expenseTotal,
      expenseNote: clampStr(sheet.expenseNote, 200),
      cashReceived,
      digitalReceived,
      closingDue,
      status: existing?.status === 'finalized' ? 'finalized' : sheet.status === 'finalized' ? 'finalized' : 'open',
      notes: clampStr(sheet.notes, 500),
      itemCount: sanitizedLines.length,
    };

    store.sheets = [savedSheet, ...store.sheets.filter((s) => s.id !== sheetId)].sort(
      (a, b) => b.date.localeCompare(a.date) || b.memoNo.localeCompare(a.memoNo)
    );
    store.sheetItems[sheetId] = sanitizedLines;

    await persistStore();
    res.json({
      sheet: savedSheet,
      savedIds: sanitizedLines.map((l) => l.productId),
    });
  });

  app.post('/api/ledger/sheets/:sheetId/finalize', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const sheetId = safeId(req.params.sheetId);
    store.sheets = store.sheets.map((s) =>
      s.id === sheetId ? { ...s, status: 'finalized' } : s
    );
    await persistStore();
    res.json({ ok: true });
  });

  app.post('/api/ledger/sheets/:sheetId/unlock', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const sheetId = safeId(req.params.sheetId);
    store.sheets = store.sheets.map((s) =>
      s.id === sheetId ? { ...s, status: 'open' } : s
    );
    await persistStore();
    res.json({ ok: true });
  });

  app.delete('/api/ledger/sheets/:sheetId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const sheetId = safeId(req.params.sheetId);
    const target = store.sheets.find((s) => s.id === sheetId);
    if (target?.status === 'finalized' && req.authSession?.role !== 'admin') {
      res.status(403).json({
        error: `লক করা হিসাব শুধুমাত্র অ্যাডমিন (${ADMIN_EMAIL}) মুছতে পারবেন।`,
      });
      return;
    }
    store.sheets = store.sheets.filter((s) => s.id !== sheetId);
    delete store.sheetItems[sheetId];
    await persistStore();
    res.json({ ok: true });
  });

  // Admin-only: Access Logs
  app.get('/api/ledger/access-logs', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ logs: store.accessLogs });
  });

  app.delete('/api/ledger/access-logs/:logId', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const logId = safeId(req.params.logId);
    store.accessLogs = store.accessLogs.filter((l) => l.id !== logId);
    await persistStore();
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
