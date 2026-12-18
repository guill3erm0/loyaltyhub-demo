import type { Metadata } from 'next';
import { Dashboard } from '@/panel/dashboard';

export const metadata: Metadata = { title: 'Panel del negocio · LoyaltyHub' };

export default function MerchantPage() {
  return <Dashboard />;
}
