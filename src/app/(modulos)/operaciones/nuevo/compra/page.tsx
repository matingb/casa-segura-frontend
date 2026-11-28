import CompraForm from '../../_components/OperacionForm/CompraForm';

interface NuevaCompraPageProps {
  searchParams: Promise<{ pedidoId?: string; items?: string }>;
}

export default async function NuevaCompraPage({ searchParams }: NuevaCompraPageProps) {
  const { pedidoId, items } = await searchParams;
  const itemIds = items
    ? items.split(',').map((id) => id.trim()).filter(Boolean)
    : undefined;

  return <CompraForm pedidoId={pedidoId} itemIds={itemIds} />;
}
