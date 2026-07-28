import { AdminAuthProvider } from '@/lib/admin-auth-context';

// Escopo do provider de auth do admin fica só sob /admin — completamente independente do
// AuthProvider de loja que já envolve o app inteiro em app/layout.tsx (chaves de token e
// contextos diferentes, sem risco de um invalidar o outro).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminAuthProvider>{children}</AdminAuthProvider>;
}
