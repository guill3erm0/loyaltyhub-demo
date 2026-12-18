import JsBarcode from 'jsbarcode';
import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function DisplayCode({ code }: { code: string }) {
  const barcode = useRef<SVGSVGElement>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (barcode.current)
      JsBarcode(barcode.current, code, {
        format: 'CODE128',
        displayValue: false,
        width: 2,
        height: 44,
        margin: 0,
        lineColor: '#162923',
      });
  }, [code]);

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(''), 2400);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback('Código copiado');
    } catch {
      setFeedback('Selecciona el código para copiarlo.');
    }
  }

  return (
    <div className="pass-code">
      <svg role="img" aria-label={`Código de barras ${code}`} ref={barcode} />
      <div className="code-value">
        <strong>{code}</strong>
        <button onClick={copy} aria-label="Copiar código" title="Copiar código">
          {feedback === 'Código copiado' ? <Check size={17} /> : <Copy size={16} />}
        </button>
      </div>
      <p role="status">{feedback || 'Muestra este código en caja'}</p>
    </div>
  );
}
