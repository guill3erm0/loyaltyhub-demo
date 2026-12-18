'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  History as HistoryIcon,
  LoaderCircle,
  UsersRound,
  X,
} from 'lucide-react';
import { Brand, ShopPicker } from '@/demo/header';
import type { Customer } from './api';
import { Directory } from './directory';
import { History } from './history';
import { usePanel } from './use-panel';

type Section = 'customers' | 'history';

export function Dashboard() {
  const { panel, failure, notice, pending, switchBusiness, save, dismiss, retry } = usePanel();
  const [section, setSection] = useState<Section>('customers');
  const [scope, setScope] = useState<Customer | null>(null);
  function show(next: Section, customer: Customer | null = null) {
    dismiss();
    setScope(customer);
    setSection(next);
  }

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
                <Link
                  className="card-link"
                  href={`/tarjeta?negocio=${panel.business.slug}`}
                  aria-disabled={!!pending}
                  onClick={(event) => {
                    if (pending) event.preventDefault();
                  }}
                >
                  <CreditCard size={18} />
                  Ver como cliente
                </Link>
              </nav>
              <ShopPicker
                shop={panel.business}
                disabled={!!pending}
                onSwitch={(slug) => {
                  show('customers');
                  void switchBusiness(slug);
                }}
              />
            </>
          )}
        </div>
      </header>
      {!panel ? (
        <main className="empty loading">
          {failure ? (
            <>
              <p role="alert">{failure}</p>
              <button className="action primary" onClick={retry}>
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
