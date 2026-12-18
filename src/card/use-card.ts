import { useEffect, useRef, useState } from 'react';
import { RequestError } from '@/demo/client';
import { fetchCard, type CustomerPass } from './api';

type State =
  | { status: 'loading' }
  | { status: 'ready'; pass: CustomerPass }
  | { status: 'error'; message: string };

function messageFor(error: unknown) {
  if (error instanceof RequestError) {
    if (error.status === 401) return 'La sesión ha caducado. Vuelve a abrir la tarjeta.';
    if (error.status === 403 || error.message === 'SESSION_CHANGED')
      return 'La sesión de la demo ha cambiado. Vuelve a abrir la tarjeta de este negocio.';
  }
  return 'No se pudo cargar tu tarjeta. Comprueba la conexión e inténtalo de nuevo.';
}

export function useCard(slug: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const startSession = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetchCard(slug, signal, startSession.current)
      .then((pass) => {
        if (!signal.aborted) setState({ status: 'ready', pass });
      })
      .catch((error) => {
        if (!signal.aborted) setState({ status: 'error', message: messageFor(error) });
      });
    return () => controller.abort();
  }, [slug, attempt]);

  function reload() {
    startSession.current = state.status === 'error';
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }
  return { state, reload };
}
