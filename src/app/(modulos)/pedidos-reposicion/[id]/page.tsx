import PedidoReposicionDetalle from '../_components/PedidoReposicionDetalle/PedidoReposicionDetalle';
import type { ModoContextoReposicion } from '../../../../lib/types/PedidoReposicion';

interface PedidoReposicionDetallePageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ modo?: string; contextoSucursalId?: string }>;
}

export default async function PedidoReposicionDetallePage({
  params,
  searchParams,
}: PedidoReposicionDetallePageProps) {
  const { id } = await params;
  const query = searchParams ? await searchParams : undefined;
  const modoInicial: ModoContextoReposicion | undefined =
    query?.modo === 'central' || query?.modo === 'pdv' ? query.modo : undefined;

  return (
    <PedidoReposicionDetalle
      pedidoId={id}
      modoInicial={modoInicial}
      contextoSucursalInicial={query?.contextoSucursalId}
    />
  );
}
