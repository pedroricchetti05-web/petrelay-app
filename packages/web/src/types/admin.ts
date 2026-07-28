// Tipos do painel administrativo — espelham o retorno de AdminService (packages/api/src/admin).
// Ficam separados de types/index.ts porque representam a visão do admin (agregados, métricas),
// não as entidades "puras" do domínio que a loja vê.

import { VerificationStatus } from './index';

export interface AdminStoreListItem {
  id: string;
  cnpj: string;
  name: string;
  tradeName: string;
  email: string;
  city: string;
  state: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  completedOrders: number;
  score?: number;
  _count: {
    products: number;
    users: number;
    ordersAsOwner: number;
    ordersAsRequester: number;
  };
}

export interface AdminStoreUser {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  createdAt: string;
}

export type StoreDocumentType = 'OWNER_ID' | 'SOCIAL_CONTRACT' | 'CONTROLLED_PRODUCTS_AUTH';

export interface AdminStoreDocument {
  id: string;
  type: StoreDocumentType;
  fileUrl: string;
  createdAt?: string;
}

export interface AdminStoreFull {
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
  facadePhotoUrl?: string | null;
  createdAt: string;
  documents: AdminStoreDocument[];
  users: AdminStoreUser[];
}

export interface OrderGroupRow {
  status: string;
  type: string;
  _count: number;
}

export interface AdminStoreDetail {
  store: AdminStoreFull;
  metrics: {
    productCount: number;
    reviewCount: number;
    ratingAvg: number | null;
    completedOrders: number;
    score: number;
    subscriptionPrice: number;
    ordersAsOwner: OrderGroupRow[];
    ordersAsRequester: OrderGroupRow[];
  };
}

export interface AdminDashboardStats {
  totalStores: number;
  totalOrders: number;
  totalProducts: number;
  subscriptionPrice: number;
  verifiedStores: number;
  storesByStatus: Record<string, number>;
  ordersByType: Record<string, number>;
  ordersByStatus: Record<string, number>;
  pendingStores: { id: string; tradeName: string; cnpj: string; city: string; createdAt: string }[];
}

export interface AiReviewReport {
  riskLevel: 'BAIXO' | 'MEDIO' | 'ALTO';
  trustScore: number;
  summary: string;
  missingFields: string[];
  inconsistencies: string[];
  documentIssues: string[];
  facadePhotoAssessment: string;
  recommendation: string;
}

export const DOC_TYPE_LABELS: Record<StoreDocumentType, string> = {
  OWNER_ID: 'Documento do proprietário (RG/CNH)',
  SOCIAL_CONTRACT: 'Contrato social',
  CONTROLLED_PRODUCTS_AUTH: 'Autorização para produtos controlados',
};
