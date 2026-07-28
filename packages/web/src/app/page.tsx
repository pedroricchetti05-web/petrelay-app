import { redirect } from 'next/navigation';

// A raiz nunca é a "home" de fato — força a decisão entre login e marketplace,
// evitando o lojista cair numa tela neutra sem próximo passo claro.
export default function RootPage() {
  redirect('/home');
}
