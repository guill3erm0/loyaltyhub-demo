'use client';
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { resetPreview } from '../client';

export function Reset() {
  const [reset, setReset] = useState(false);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 max-[840px]:justify-center">
      <span>Cambios solo en esta pestaña.</span>
      <button
        className="text-link"
        type="button"
        onClick={() => {
          resetPreview();
          setReset(true);
        }}
      >
        <RotateCcw size={14} aria-hidden="true" />
        <span aria-live="polite">{reset ? 'Demo reiniciada' : 'Reiniciar demo'}</span>
      </button>
    </div>
  );
}
