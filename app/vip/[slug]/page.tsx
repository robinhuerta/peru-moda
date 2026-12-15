import type { Metadata } from 'next';
import VipProduct from '@/components/VipProduct';

export const metadata: Metadata = {
  title: 'Zona VIP | Perú & Moda',
  robots: { index: false },
};

export default function VipProductPage({ params }: { params: { slug: string } }) {
  return <VipProduct slug={params.slug} />;
}
