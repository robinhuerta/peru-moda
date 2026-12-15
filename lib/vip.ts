'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type DBProduct } from '@/lib/api';

const VIP_CODE_KEY = 'perumoda-vip-code';

export function getVipCode(): string | null {
  return localStorage.getItem(VIP_CODE_KEY);
}

type VipState =
  | { status: 'loading' }
  | { status: 'locked'; error?: string }
  | { status: 'open'; clientName: string; products: DBProduct[] };

export function useVipCatalog() {
  const [state, setState] = useState<VipState>({ status: 'loading' });

  const enter = useCallback(async (code: string) => {
    try {
      const catalog = await api.vipCatalog(code);
      if (!catalog) {
        localStorage.removeItem(VIP_CODE_KEY);
        setState({ status: 'locked', error: 'Este código no es válido o ya no está activo.' });
        return;
      }
      localStorage.setItem(VIP_CODE_KEY, code);
      setState({ status: 'open', ...catalog });
    } catch {
      setState({ status: 'locked', error: 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.' });
    }
  }, []);

  const exit = useCallback(() => {
    localStorage.removeItem(VIP_CODE_KEY);
    setState({ status: 'locked' });
  }, []);

  useEffect(() => {
    const stored = getVipCode();
    if (stored) enter(stored);
    else setState({ status: 'locked' });
  }, [enter]);

  return { state, enter, exit };
}
