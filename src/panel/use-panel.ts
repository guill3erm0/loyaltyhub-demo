import { useEffect, useRef, useState } from 'react';
import { RequestError } from '@/demo/client';
import {
  openBusiness,
  readPanel,
  recordVisit,
  resumeBusiness,
  type Panel,
  type Action,
  type Customer,
} from './api';

type Notice = { type: 'success' | 'error'; message: string };

function writeError(error: unknown): Notice {
  if (error instanceof RequestError) {
    if (error.message === 'CYCLE_MISMATCH')
      return {
        type: 'error',
        message: 'Esta recompensa ya se canjeó. Hemos actualizado la ficha.',
      };
    if (error.message === 'INSUFFICIENT_STAMPS')
      return { type: 'error', message: 'El cliente todavía no tiene suficientes sellos.' };
    if (error.message === 'CARD_LIMIT_REACHED')
      return { type: 'error', message: 'La tarjeta ha alcanzado su límite.' };
    if (error.status < 500)
      return { type: 'error', message: 'No se pudo guardar el cambio. Revisa la ficha.' };
  }
  return {
    type: 'error',
    message: 'No se pudo confirmar la operación. Revisa el historial antes de repetirla.',
  };
}

export function usePanel() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const writing = useRef(false);
  const retrySlug = useRef('bruma-coffee');

  useEffect(() => {
    const controller = new AbortController();
    resumeBusiness(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setPanel(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure('No se pudo abrir el panel del negocio.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (notice?.type !== 'success') return;
    const timeout = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timeout);
  }, [notice]);

  async function switchBusiness(slug: string) {
    if (writing.current) return;
    retrySlug.current = slug;
    setPanel(null);
    setFailure('');
    setNotice(null);
    try {
      setPanel(await openBusiness(slug));
    } catch {
      setFailure('No se pudo abrir el negocio. Comprueba tu conexión.');
    }
  }

  async function save(customer: Customer, action: Action) {
    if (writing.current || !panel) return;
    writing.current = true;
    setPending(action);
    setNotice(null);
    let feedback: Notice;
    try {
      await recordVisit(customer, action);
      feedback = {
        type: 'success',
        message: action === 'stamps' ? 'Sello añadido' : 'Recompensa canjeada',
      };
    } catch (error) {
      feedback = writeError(error);
    }

    // Refresh on success, rejected stale cycles and ambiguous network failures.
    // Replaying the POST could count the same visit twice.
    try {
      const updated = await readPanel();
      if (updated.business.slug !== panel.business.slug)
        throw new RequestError(409, 'SESSION_CHANGED');
      setPanel(updated);
      setNotice(feedback);
    } catch {
      retrySlug.current = panel.business.slug;
      setPanel(null);
      setFailure(
        'No se pudo actualizar la ficha. Vuelve a abrir el negocio y revisa el historial antes de repetir la operación.',
      );
    } finally {
      writing.current = false;
      setPending(null);
    }
  }

  return {
    panel,
    failure,
    notice,
    pending,
    switchBusiness,
    save,
    dismiss: () => setNotice(null),
    retry: () => switchBusiness(retrySlug.current),
  };
}
