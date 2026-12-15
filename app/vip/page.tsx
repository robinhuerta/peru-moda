import type { Metadata } from 'next';
import VipCatalog from '@/components/VipCatalog';

export const metadata: Metadata = {
  title: 'Zona VIP | Perú & Moda',
  description: 'Gorras exclusivas para clientes VIP de Perú & Moda.',
};

export default function VipPage() {
  return <VipCatalog />;
}
