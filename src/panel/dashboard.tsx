'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Coffee,
  History as HistoryIcon,
  LoaderCircle,
  Scissors,
  UsersRound,
  X,
} from 'lucide-react';
import type { Customer } from './api';
import { Directory } from './directory';
import { History } from './history';
import { usePanel } from './use-panel';

type Section = 'customers' | 'history';

function Brand() {
  return (
    <div className="brand">
      <svg aria-hidden="true" width="38" height="38" viewBox="0 0 42 42" fill="none">
        <g transform="rotate(-13 21 21)">
          <rect x="3" y="6" width="31" height="27" rx="7" fill="#ffae7e" />
        </g>
        <rect
          x="6"
          y="11"
          width="34"
          height="27"
          rx="7.5"
          fill="#df502c"
          stroke="white"
          strokeWidth="2"
        />
        <path
          d="M23 15.9c1.2 5.2 3.2 7.3 8.6 8.6-5.3 1-7.5 3.4-8.6 8.6-1.2-5.2-3.4-7.5-8.6-8.6 5.2-1.2 7.4-3.4 8.6-8.6Z"
          fill="white"
        />
      </svg>
      LoyaltyHub
    </div>
  );
}

export function Dashboard() {
  const { panel, failure, notice, pending, switchBusiness, save, dismiss } = usePanel();
  const [section, setSection] = useState<Section>('customers');
  const [scope, setScope] = useState<Customer | null>(null);
  function show(next: Section, customer: Customer | null = null) {
    dismiss();
    setScope(customer);
    setSection(next);
  }
  const shop = panel?.business.slug;

  return (
    <>
      <header className="topbar">
        <div className="wrap header-inner">
          <Brand />
          {panel && (
            <>
              <nav aria-label="Panel del negocio">
                <button
                  aria-pressed={section === 'customers'}
                  disabled={!!pending}
                  onClick={() => show('customers')}
                >
                  <UsersRound size={18} />
                  Clientes
                </button>
                <button
                  aria-pressed={section === 'history'}
                  disabled={!!pending}
                  onClick={() => show('history')}
                >
                  <HistoryIcon size={18} />
                  Historial
                </button>
              </nav>
              <div className="merchant">
                <span className="demo-label">
                  <i />
                  Modo demo
                </span>
                <label className="merchant-switch">
                  <span className="shop-logo">
                    {shop === 'bruma-coffee' ? <Coffee size={19} /> : <Scissors size={19} />}
                  </span>
                  <span>{panel.business.name}</span>
                  <ChevronDown size={16} />
                  <select
                    aria-label="Negocio"
                    value={shop}
                    disabled={!!pending}
                    onChange={(event) => {
                      show('customers');
                      void switchBusiness(event.target.value);
                    }}
                  >
                    <option value="bruma-coffee">Bruma Coffee</option>
                    <option value="studio-ambar">Studio Ámbar</option>
                  </select>
                </label>
              </div>
            </>
          )}
        </div>
      </header>
      {!panel ? (
        <main className="empty loading">
          {failure ? (
            <>
              <p role="alert">{failure}</p>
              <button
                className="action primary"
                onClick={() => switchBusiness(shop ?? 'bruma-coffee')}
              >
                Volver al panel
              </button>
            </>
          ) : (
            <>
              <LoaderCircle className="animate-spin" size={25} />
              Cargando panel…
            </>
          )}
        </main>
      ) : section === 'customers' ? (
        <Directory
          data={panel}
          pending={pending}
          save={save}
          onHistory={(customer) => show('history', customer)}
        />
      ) : (
        <History key={scope?.id ?? 'all'} movements={panel.movements} customer={scope} />
      )}
      {notice && (
        <div
          className={`toast ${notice.type}`}
          role={notice.type === 'success' ? 'status' : 'alert'}
        >
          {notice.type === 'success' ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}
          <span>{notice.message}</span>
          <button aria-label="Cerrar aviso" onClick={dismiss}>
            <X size={17} />
          </button>
        </div>
      )}
    </>
  );
}
