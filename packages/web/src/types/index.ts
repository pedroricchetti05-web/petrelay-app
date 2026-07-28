// Espelha os enums/models do Prisma (packages/api/prisma/schema.prisma) — mantidos em
// um único arquivo por simplicidade do MVP; se o domínio crescer, dividir por módulo.

export type OrderType = 'LOAN' | 'TRADE' | 'SALE';
export type OrderStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ProductCondition = 'NEW' | 'SEMI_NEW' | 'USED';
export type ProductStatus = 'AVAILABLE' | 'RESERVED' | 'INACTIVE';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type NotificationType =
  | 'NEW_ORDER'
  | 'ORDER_ACCEPTED'
  | 'ORDER_REJECTED'
  | 'NEW_MESSAGE'
  | 'PRODUCT_AVAILABLE'
  | 'RETURN_REMINDER';

export interface StoreSummary {
  id: string;
  tradeName: string;
  city?: string;
  state?: string;
  facadePhotoUrl?: string | null;
}

// Retorno de GET /stores/nearby — alimenta o mapa interativo da aba Início.
export interface NearbyStore {
  id: string;
  tradeName: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  facadePhotoUrl?: string | null;
  availableProductsCount: number;
  distanceKm: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface ProductPhoto {
  id: string;
  url: string;
  position: number;
}

export interface Product {
  id: string;
  storeId: string;
  categoryId: string;
  category?: Category;
  store?: StoreSummary;
  name: string;
  description: string;
  brand?: string | null;
  model?: string | null;
  quantity: number;
  condition: ProductCondition;
  city: string;
  costValue: string;
  expirationDate?: string | null;
  salePrice?: string | null;
  acceptsSale: boolean;
  acceptsLoan: boolean;
  maxLoanDays?: number | null;
  acceptsTrade: boolean;
  status: ProductStatus;
  photos: ProductPhoto[];
  createdAt: string;
}

export interface Order {
  id: string;
  type: OrderType;
  status: OrderStatus;
  productId: string;
  product?: Product;
  offeredProductId?: string | null;
  offeredProduct?: Product | null;
  requesterStoreId: string;
  requesterStore?: StoreSummary;
  ownerStoreId: string;
  ownerStore?: StoreSummary;
  pickupDate?: string | null;
  loanDays?: number | null;
  returnDueDate?: string | null;
  returnedAt?: string | null;
  referenceValue?: string | null;
  agreedPrice?: string | null;
  conversation?: { id: string } | null;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderStoreId: string;
  senderUserId: string;
  content: string;
  readAt?: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  storeAId: string;
  storeBId: string;
  storeA?: StoreSummary;
  storeB?: StoreSummary;
  orderId?: string | null;
  order?: { id: string; type: OrderType; status: OrderStatus; productId: string } | null;
  messages?: Message[];
  updatedAt: string;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface StoreProfile {
  id: string;
  cnpj: string;
  name: string;
  tradeName: string;
  email: string;
  phone?: string | null;
  addressLine: string;
  city: string;
  state: string;
  zipCode: string;
  verificationStatus: VerificationStatus;
  verificationNote?: string | null;
  vetName?: string | null;
  vetCrmv?: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
