export type AppView = 'ledger' | 'history' | 'catalog' | 'dsrs' | 'admin_logs';

export type AuthMethodType = 'username_password' | 'phone_otp' | 'gmail_otp' | 'google_gmail';

export interface AccessLogEntry {
  id: string;
  uid: string;
  authMethod: AuthMethodType;
  contact: string;
  phone: string;
  email: string;
  displayName: string;
  deviceInfo: string;
  loggedInAtIso: string;
}

export type SheetStatus = 'open' | 'finalized';

export interface DealerProfile {
  uid: string;
  displayName: string;
  email: string;
  dealerPointName: string;
  ownerName: string;
  phone: string;
  address: string;
}

export interface DsrProfile {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  defaultRoute: string;
  openingDue: number;
  active: boolean;
}

export interface ProductItem {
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

export interface SheetLineEntry {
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

export interface ComputedSheetLine extends SheetLineEntry {
  outTotalPcs: number;
  retTotalPcs: number;
  netTotalPcs: number;
  netCtnPart: number;
  netPcsPart: number;
  ratePerPc: number;
  lineTotal: number;
  hasActivity: boolean;
}

export interface DsrSheetRecord {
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
  status: SheetStatus;
  notes: string;
  itemCount: number;
  updatedAtLabel?: string;
}
