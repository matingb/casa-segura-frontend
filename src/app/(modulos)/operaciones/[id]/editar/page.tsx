import EditarOperacion from '../../_components/OperacionForm/EditarOperacion';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ convertir?: string }>;
}

export default async function EditarOperacionPage({ params, searchParams }: PageProps) {
  const [{ id }, { convertir }] = await Promise.all([params, searchParams]);
  return <EditarOperacion id={id} convertir={convertir === 'si'} />;
}
