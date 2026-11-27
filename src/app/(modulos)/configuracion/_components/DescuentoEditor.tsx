'use client';

import { useId, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Combobox from '../../../../components/ui/Combobox/Combobox';
import MarcaObligatoria from '../../../../components/ui/MarcaObligatoria/MarcaObligatoria';
import { DescuentoSucursal } from '../../../../lib/types/Tipo';
import { clasificacionClient } from '../../../../lib/api/clasificacion.client';
import { useToast } from '../../../../context/ToastContext';
import DescuentoEtiqueta from './DescuentoEtiqueta';
import styles from './DescuentoEditor.module.css';

interface DescuentoEditorProps {
  destino: 'tipos' | 'subtipos';
  id: string;
  nombre: string;
  descuentoGeneral: number | null;
  descuentosSucursal: DescuentoSucursal[];
  textoSinDescuento: string;
  sucursales: { id: string; nombre: string }[];
  onChanged: () => Promise<void>;
}

interface EdicionSucursal {
  original?: DescuentoSucursal;
  sucursalId: string;
  porcentaje: string;
  faltaQuitarOriginal?: boolean;
}

function porcentajeValido(texto: string) {
  const numero = Number(texto);
  return texto.trim() !== '' && Number.isFinite(numero) && numero >= 0 && numero <= 100;
}

export default function DescuentoEditor({
  destino,
  id,
  nombre,
  descuentoGeneral,
  descuentosSucursal,
  textoSinDescuento,
  sucursales,
  onChanged,
}: DescuentoEditorProps) {
  const { showSuccess, showError } = useToast();
  const generalId = useId();
  const ayudaGeneralId = useId();
  const [generalDraft, setGeneralDraft] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<EdicionSucursal | null>(null);
  const [guardando, setGuardando] = useState(false);

  const sucursalesUsadas = new Set(descuentosSucursal.map((fila) => fila.sucursalId));
  const quedanSucursales = sucursales.some((sucursal) => !sucursalesUsadas.has(sucursal.id));
  const accionesBloqueadas = guardando || generalDraft !== null || edicion !== null;

  const persistir = async (guardar: () => Promise<void>, mensaje: string, alGuardar?: () => void) => {
    setGuardando(true);
    try {
      await guardar();
      await onChanged();
      alGuardar?.();
      showSuccess(mensaje);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudieron guardar los descuentos.');
      await onChanged();
    } finally {
      setGuardando(false);
    }
  };

  const aplicarGeneral = (evt: React.FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (guardando || generalDraft === null || (generalDraft !== '' && !porcentajeValido(generalDraft))) return;
    const porcentaje = Number(generalDraft);
    const valor = porcentaje === 0 ? null : porcentaje;
    if (valor === descuentoGeneral) {
      setGeneralDraft(null);
      return;
    }
    return persistir(
      () => clasificacionClient.setDescuentoGeneral(destino, id, valor),
      `Descuento general de "${nombre}" actualizado.`,
      () => setGeneralDraft(null),
    );
  };

  const quitarSucursal = (fila: DescuentoSucursal) => persistir(
    () => clasificacionClient.eliminarDescuentoSucursal(fila.id),
    `Descuento de "${fila.sucursalNombre}" quitado de "${nombre}".`,
    () => setEdicion(null),
  );

  const aplicarSucursal = (draft: EdicionSucursal) => {
    const original = draft.original;
    const porcentaje = Number(draft.porcentaje);
    if (porcentaje === 0) {
      if (original) return quitarSucursal(original);
      setEdicion(null);
      return;
    }
    return persistir(async () => {
      if (!draft.faltaQuitarOriginal) {
        await clasificacionClient.setDescuentoSucursal(destino, id, draft.sucursalId, porcentaje);
      }
      if (original && original.sucursalId !== draft.sucursalId) {
        // Si falla la baja, el siguiente intento solo tiene que quitar el descuento de origen.
        setEdicion({ ...draft, faltaQuitarOriginal: true });
        if (descuentosSucursal.some((fila) => fila.id === original.id)) {
          await clasificacionClient.eliminarDescuentoSucursal(original.id);
        }
      }
    }, `Descuento por sucursal de "${nombre}" guardado.`, () => setEdicion(null));
  };

  const renderEdicion = (draft: EdicionSucursal) => {
    const opciones = sucursales
      .filter((sucursal) => !sucursalesUsadas.has(sucursal.id) || sucursal.id === draft.original?.sucursalId
        || (draft.faltaQuitarOriginal && sucursal.id === draft.sucursalId))
      .map((sucursal) => ({ value: sucursal.id, label: sucursal.nombre }));
    const original = draft.original;
    if (original && !opciones.some((opcion) => opcion.value === original.sucursalId)) {
      opciones.push({ value: original.sucursalId, label: original.sucursalNombre });
    }

    return (
      <div className={styles.filaEdicion}>
        <Combobox
          label="Sucursal"
          required
          options={opciones}
          value={draft.sucursalId}
          onChange={(sucursalId) => setEdicion({ ...draft, sucursalId })}
          placeholder="Seleccionar sucursal"
          disabled={guardando || draft.faltaQuitarOriginal}
        />
        <label className={styles.label}>
          <span>Descuento<MarcaObligatoria /></span>
          <span className={styles.percentInput}>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.porcentaje}
              onChange={(e) => setEdicion({ ...draft, porcentaje: e.target.value })}
              placeholder="0"
              aria-required="true"
              disabled={guardando || draft.faltaQuitarOriginal}
            />
            <span className={styles.percentSign} aria-hidden="true">%</span>
          </span>
        </label>
        <button
          type="button"
          className={styles.btnAplicar}
          onClick={() => aplicarSucursal(draft)}
          disabled={guardando || !opciones.some((opcion) => opcion.value === draft.sucursalId)
            || !porcentajeValido(draft.porcentaje)}
        >
          {draft.faltaQuitarOriginal && !guardando ? 'Reintentar' : 'Aplicar'}
        </button>
        <button type="button" className={styles.btnCancelar} onClick={() => setEdicion(null)} disabled={guardando}>
          Cancelar
        </button>
      </div>
    );
  };

  return (
    <div className={styles.editor}>
      <div className={styles.generalRow}>
        <div className={styles.descripcionGeneral}>
          <span id={generalId} className={styles.sectionTitle}>
            Descuento general de la {destino === 'tipos' ? 'categoría' : 'subcategoría'}
          </span>
          <p className={styles.hint}>Se aplica cuando no hay un descuento específico para la sucursal.</p>
          {generalDraft !== null && (
            <p id={ayudaGeneralId} className={styles.hint}>Dejalo vacío para {textoSinDescuento}.</p>
          )}
        </div>
        {generalDraft === null ? (
          <div className={styles.accionesGeneral}>
            <DescuentoEtiqueta descuento={descuentoGeneral} mostrarCero />
            <button
              type="button"
              className={styles.btnEditarFila}
              onClick={() => setGeneralDraft(descuentoGeneral === null ? '' : String(descuentoGeneral))}
              aria-label={`Editar descuento general de ${nombre}`}
              disabled={accionesBloqueadas}
            >
              <Pencil size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <form className={styles.accionesGeneral} onSubmit={aplicarGeneral}>
            <div className={styles.percentInput}>
              <input
                aria-labelledby={generalId}
                aria-describedby={ayudaGeneralId}
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={generalDraft}
                onChange={(e) => setGeneralDraft(e.target.value)}
                placeholder="—"
                autoFocus
                disabled={guardando}
              />
              <span className={styles.percentSign} aria-hidden="true">%</span>
            </div>
            <button type="submit" className={styles.btnAplicar} disabled={guardando}>
              Aplicar
            </button>
            <button type="button" className={styles.btnCancelar} onClick={() => setGeneralDraft(null)} disabled={guardando}>
              Cancelar
            </button>
          </form>
        )}
      </div>

      <div className={styles.excepciones}>
        <span className={styles.sectionTitle}>Descuento por sucursal</span>
        {descuentosSucursal.length === 0 && !edicion && (
          <p className={styles.hint}>No hay descuentos por sucursal.</p>
        )}
        {descuentosSucursal.length > 0 && (
          <ul className={styles.listaSucursales}>
            {descuentosSucursal.map((fila) => (
              <li key={fila.sucursalId} className={styles.filaSucursal}>
                {edicion?.original?.id === fila.id ? renderEdicion(edicion) : (
                  <>
                    <span className={styles.nombreSucursal}>{fila.sucursalNombre}</span>
                    <DescuentoEtiqueta descuento={fila.porcentaje} mostrarCero />
                    <button
                      type="button"
                      className={styles.btnEditarFila}
                      onClick={() => setEdicion({
                        original: fila,
                        sucursalId: fila.sucursalId,
                        porcentaje: String(fila.porcentaje),
                      })}
                      aria-label={`Editar descuento de ${fila.sucursalNombre}`}
                      disabled={accionesBloqueadas}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.btnQuitarFila}
                      onClick={() => quitarSucursal(fila)}
                      aria-label={`Quitar descuento de ${fila.sucursalNombre}`}
                      disabled={accionesBloqueadas}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {edicion && !descuentosSucursal.some((fila) => fila.id === edicion.original?.id) && renderEdicion(edicion)}
        {quedanSucursales && (
          <button
            type="button"
            className={styles.btnAgregar}
            onClick={() => setEdicion({ sucursalId: '', porcentaje: '' })}
            disabled={accionesBloqueadas}
          >
            <Plus size={14} aria-hidden="true" />
            Agregar sucursal
          </button>
        )}
      </div>
    </div>
  );
}
