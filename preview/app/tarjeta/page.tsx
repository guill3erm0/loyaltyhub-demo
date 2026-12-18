'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CustomerView } from '@/card/customer-view';
import { demoShop, shops } from '@/demo/shops';
import '@/card/card.css';

function Card() {
  const shop = demoShop(useSearchParams().get('negocio')) ?? shops[0];
  return <CustomerView key={shop.slug} shop={shop} />;
}

export default function CardPage() {
  return (
    <Suspense fallback={<p role="status">Cargando tarjeta…</p>}>
      <Card />
    </Suspense>
  );
}
