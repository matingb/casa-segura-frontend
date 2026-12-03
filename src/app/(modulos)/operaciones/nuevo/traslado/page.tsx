import TrasladoForm from '../../_components/OperacionForm/TrasladoForm';

export default async function NuevoTrasladoPage({ searchParams }: { searchParams: Promise<{ pedidoId?: string }> }) {
  const { pedidoId } = await searchParams;
  return <TrasladoForm pedidoId={pedidoId} />;
}
