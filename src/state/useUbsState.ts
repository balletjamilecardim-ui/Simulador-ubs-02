import { useCallback, useEffect, useState } from 'react';
import { loadUbsState, saveUbsState, type UbsState } from './ubsState';
import { profileKey, getSession } from './auth';

// Estado central compartilhado: carrega do perfil da conta logada e salva a cada mudança.
// A troca de conta remonta este hook (key no GameShell), limpando o estado em memória.
export function useUbsState(): [UbsState, (updater: (prev: UbsState) => UbsState) => void] {
  const [state, setState] = useState<UbsState>(() => {
    const session = getSession();
    return loadUbsState(session ? profileKey(session) : null);
  });

  useEffect(() => {
    const session = getSession();
    if (session) saveUbsState(state, profileKey(session));
  }, [state]);

  const update = useCallback((updater: (prev: UbsState) => UbsState) => {
    setState(updater);
  }, []);

  return [state, update];
}
