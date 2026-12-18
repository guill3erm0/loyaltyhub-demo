import type { Metadata } from 'next';
import { CustomerView } from '@/card/customer-view';
import { demoShop, shops } from '@/demo/shops';
import '@/card/card.css';

export const metadata: Metadata = { title: 'Mi tarjeta · LoyaltyHub' };

export default async function CardPage({ searchParams }: PageProps<'/tarjeta'>) {
  const { negocio } = await searchParams;
  const shop = demoShop(negocio) ?? shops[0];
  return <CustomerView key={shop.slug} shop={shop} />;
}
