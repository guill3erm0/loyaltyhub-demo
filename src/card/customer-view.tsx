'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { AlertCircle, ArrowUpRight, LoaderCircle, RefreshCw, Store } from 'lucide-react';
import { Brand, ShopPicker } from '@/demo/header';
import type { shops } from '@/demo/shops';
import { LoyaltyPass } from './loyalty-pass';
import { useCard } from './use-card';

export function CustomerView({ shop }: { shop: (typeof shops)[number] }) {
  const { state, reload } = useCard(shop.slug);
  const router = useRouter();
  const [switching, startTransition] = useTransition();
  const loading = switching || state.status === 'loading';

  function changeShop(slug: string) {
    startTransition(() => router.replace(`/tarjeta?negocio=${slug}`));
  }

  return (
    <div className="card-page">
      <header className="topbar">
        <div className="wrap header-inner">
          <Brand />
          <ShopPicker shop={shop} onSwitch={changeShop} disabled={loading} />
        </div>
      </header>
      <main className="pass-wrap">
        <div className="pass-heading">
          <h1>Mi tarjeta</h1>
          <button
            type="button"
            className="refresh"
            disabled={loading}
            onClick={reload}
            aria-label="Actualizar tarjeta"
          >
            <RefreshCw className={loading ? 'animate-spin' : ''} size={16} />
            Actualizar
          </button>
        </div>
        {loading ? (
          <div className="pass-placeholder" role="status">
            <LoaderCircle className="animate-spin" size={28} />
            Cargando tarjeta…
          </div>
        ) : state.status === 'error' ? (
          <div className="pass-placeholder">
            <AlertCircle size={28} />
            <p role="alert">{state.message}</p>
            <button className="refresh" onClick={reload}>
              Reintentar
            </button>
          </div>
        ) : (
          <LoyaltyPass pass={state.pass} />
        )}
        <Link href={`/panel?negocio=${shop.slug}`} className="merchant-link">
          <Store size={17} />
          Ver como negocio
          <ArrowUpRight size={15} />
        </Link>
      </main>
    </div>
  );
}
