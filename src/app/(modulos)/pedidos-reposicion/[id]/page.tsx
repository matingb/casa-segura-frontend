import PedidoReposicionDetalle from '../_components/PedidoReposicionDetalle/PedidoReposicionDetalle';

interface PedidoReposicionDetallePageProps {
  params: Promise<{ id: string }>;
}

export default async function PedidoReposicionDetallePage({ params }: PedidoReposicionDetallePageProps) {
  const { id } = await params;
  return <PedidoReposicionDetalle pedidoId={id} />;
}
