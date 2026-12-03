import MovimientoForm from '../../_components/OperacionForm/MovimientoForm';

export default async function NuevoAjustePage({ searchParams }: { searchParams: Promise<{ trasladoId?: string }> }) {
  const { trasladoId } = await searchParams;
  return <MovimientoForm ajuste trasladoId={trasladoId} />;
}
