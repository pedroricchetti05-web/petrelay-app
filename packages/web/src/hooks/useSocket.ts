'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { tokenStorage } from '@/lib/tokens';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:3001';

// Um socket por sessão de app (namespace /chat) — autentica com o access token atual.
// Se o token expirar, o gateway derruba a conexão; nesse caso o componente que usa o hook
// deve simplesmente confiar no fallback REST (ChatService.sendMessage) até reconectar.
export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const token = tokenStorage.getAccessToken();
    if (!token) return;

    const socket = io(`${WS_URL}/chat`, { auth: { token }, transports: ['websocket'] });
    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return socketRef;
}
