import { redirect } from 'next/navigation';

// /admin em si nunca é uma tela — cai no dashboard, que por sua vez redireciona pra
// /admin/login se não houver sessão de admin válida (ver AdminShell).
export default function AdminRootPage() {
  redirect('/admin/dashboard');
}
