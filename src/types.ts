import type { Timestamp } from 'firebase/firestore';

export type ProductType = 'username' | 'gamepass' | 'login';

export type PaymentStatus =
  | 'waiting_payment'
  | 'proof_submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'expired';

export type OrderStatus =
  | 'pending_payment'
  | 'waiting_verification'
  | 'paid'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export type CustomerType = 'guest' | 'registered';

export type AdminRole = 'admin' | 'superadmin';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  whatsapp?: string;
  robloxUsername?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdminMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: string[];
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  robuxAmount: number;
  price: number;
  categoryId?: string;
  categoryName?: string;
  productType: ProductType;
  terms?: string;
  isActive: boolean;
  isFeatured: boolean;
  displayOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OrderRecord {
  id: string;
  orderId: string;
  guestTokenHash: string;
  customerType: CustomerType;
  userId: string;
  customerEmail: string;
  whatsapp: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  robloxAvatarUrl: string;
  gamepassUrl: string;
  productId: string;
  productNameSnapshot: string;
  productTypeSnapshot: ProductType;
  robuxAmountSnapshot: number;
  priceSnapshot: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentDeadline: string;
  proofSubmitted: boolean;
  internalNotes: string;
  publicNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OrderTracker {
  orderId: string;
  tokenHash: string;
  productNameSnapshot: string;
  productTypeSnapshot: ProductType;
  robuxAmountSnapshot: number;
  priceSnapshot: number;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxAvatarUrl: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentDeadline: string;
  proofSubmitted: boolean;
  publicNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  tokenHash: string;
  userId: string;
  customerType: CustomerType;
  amount: number;
  proofUrl: string;
  hasProofBlob: boolean;
  proofNote: string;
  status: PaymentStatus;
  rejectionReason: string;
  verifiedBy: string;
  verifiedAt: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SiteSettings {
  websiteName: string;
  tagline: string;
  heroHeadline: string;
  heroDescription: string;
  heroPill: string;
  logoUrl: string;
  faviconUrl: string;
  heroIllustrationUrl: string;
  primaryColor: string;
  accentColor: string;
  footerText: string;
  whatsappNumber: string;
  socialLinks: {
    instagram?: string;
    tiktok?: string;
    discord?: string;
    youtube?: string;
  };
  termsText: string;
  privacyText: string;
  qrisEnabled?: boolean;
  qrisImageUrl?: string;
  paymentInstructions?: string;
  paymentValidityMinutes?: number;
  updatedAt?: Timestamp | null;
}

export interface SiteBanner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  linkUrl?: string;
  isActive: boolean;
  displayOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  orderId?: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  createdAt: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: Timestamp | null;
}

export interface RobloxAccount {
  verified: boolean;
  userId: string;
  username: string;
  displayName: string;
  hasVerifiedBadge: boolean;
  avatarUrl: string;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'catalog' }
  | { page: 'how-to-order' }
  | { page: 'track' }
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'forgot-password' }
  | { page: 'account' }
  | { page: 'checkout'; productId: string }
  | { page: 'payment'; orderId: string; tokenHash?: string; accessCode?: string }
  | { page: 'terms' }
  | { page: 'privacy' }
  | { page: 'admin'; tab?: AdminTab };

export interface ChatSession {
  id: string;
  sessionId: string;
  customerName: string;
  whatsapp: string;
  orderId: string;
  userId: string;
  status: 'open' | 'closed';
  lastMessage: string;
  lastMessageSender: 'customer' | 'admin';
  lastMessageAt: Timestamp | null;
  adminUnreadCount: number;
  customerUnreadCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  sender: 'customer' | 'admin';
  message: string;
  imageUrl: string;
  timestamp: Timestamp | null;
  readStatus: 'sent' | 'read';
}

export interface ChatSettings {
  adminOnline: boolean;
  chatGreeting?: string;
  chatOfflineMessage?: string;
  updatedAt?: Timestamp | null;
}

export type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'payments'
  | 'livechat'
  | 'customers'
  | 'banners'
  | 'settings'
  | 'logs'
  | 'admins';
