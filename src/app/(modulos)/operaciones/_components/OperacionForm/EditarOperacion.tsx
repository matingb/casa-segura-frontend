'use client';

import Link from 'next/link';
import { useOperacionDetalle } from '../../_hooks/useOperacionDetalle';
import CompraForm from './CompraForm';
import VentaForm from './VentaForm';
import TrasladoForm from './TrasladoForm';

export default function EditarOperacion({ id, convertir }: { id: string; convertir: boolean }) {
  const { operacion, isLoading, error } = useOperacionDetalle(id);
  if (isLoading) return <p>Cargando operación…</p>;
  const permitida = convertir ? operacion?.acciones?.convertir : operacion?.acciones?.editar;
  if (!operacion || !permitida) {
    return <p role="alert">{error ?? 'La operación ya no admite esta acción.'} <Link href={`/operaciones/${id}`}>Volver al detalle</Link></p>;
  }
  const edicion = { operacion, convertir };
  return operacion.tipoNombre === 'Compra' ? <CompraForm key={id} edicion={edicion} />
    : operacion.tipoNombre === 'Venta' ? <VentaForm key={id} edicion={edicion} />
    : <TrasladoForm key={id} edicion={edicion} />;
}
