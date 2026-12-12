import { DsrProfile, ProductItem } from '../types/ledger';

export const ADMIN_NAME = 'MD Albe';
export const OWNER_ADMIN_EMAIL = 'albeal658@gmail.com';

export const DEFAULT_DEALER_INFO = {
  dealerPointName: 'PRAN UHT ও ডেইরি ডিলার পয়েন্ট',
  ownerName: 'MD Albe',
  phone: '',
  address: '',
};

export const PRODUCT_CATEGORIES: string[] = [
  'UHT Milk',
  'UHTP-Fino',
  'Pasteurised',
  'Flavoured Milk',
  'Cheese & Ghee',
  'Doi & Sweet',
  'Laban & Matha',
  'Juice & Drinks',
  'অন্যান্য',
];

// Catalog starts completely empty so only Admin (albeal658@gmail.com) defines product names & TP rates
export const DEFAULT_PRODUCTS: Omit<ProductItem, 'ownerId'>[] = [];

export const DEFAULT_DSRS: Omit<DsrProfile, 'ownerId'>[] = [
  {
    id: 'dsr-1',
    name: 'মোঃ বিজয়',
    phone: '',
    defaultRoute: 'মেইন বাজার ও স্টেশন রোড',
    openingDue: 0,
    active: true,
  },
];
