'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { X, Plus, FileDown, Pencil, User, Percent, Building2, MapPin, ArrowLeft, Trash2 } from 'lucide-react';
import Card from '../../../../components/ui/Card/Card';
import Button from '../../../../components/ui/Button/Button';
import BotonConMotivo, { SIN_CAMBIOS } from '../../../../components/ui/Button/BotonConMotivo';
import Input from '../../../../components/ui/Input/Input';
import Select from '../../../../components/ui/Select/Select';
import Combobox from '../../../../components/ui/Combobox/Combobox';
import Badge from '../../../../components/ui/Badge/Badge';
import DetailField from '../../../../components/ui/DetailField/DetailField';
import ConfirmActionModal from '../../../../components/ui/ConfirmActionModal/ConfirmActionModal';
import {
  Cliente,
  TipoCliente,
  TIPOS_CLIENTE,
  TIPOS_DOCUMENTO,
  CONDICIONES_IVA,
  tipoClienteLabel,
} from '../../../../lib/types/Cliente';
import { clienteClient } from '../../../../lib/api/cliente.client';
import { CatalogoApiError } from '../../../../lib/api/apiError';
import { useClienteDetalle } from '../_hooks/useClienteDetalle';
import { Sucursal, sucursalClient } from '../../../../lib/api/sucursal.client';
import { Region, regionClient } from '../../../../lib/api/region.client';
import { useToast } from '../../../../context/ToastContext';
import { formatPorcentaje, parseNum } from '../../../../lib/utils/formatters';
import ClienteDescuentos from './ClienteDescuentos/ClienteDescuentos';
import ClienteListaPreciosModal from './ClienteListaPreciosModal/ClienteListaPreciosModal';
import { useSucursales } from '../../../../context/SucursalContext';
import styles from './ClienteForm.module.css';
import ProvinciaSelect from './ProvinciaSelect';

interface ClienteFormProps {
  title: string;
  cliente?: Cliente;
  clienteId?: string;
  readOnly?: boolean;
}

interface AsignacionSucursalRegion {
  id: number;
  sucursalId: string;
  regionId: string;
}

function asignacionesIniciales(cliente?: Cliente): AsignacionSucursalRegion[] {
  if (cliente && cliente.sucursales.length > 0) {
    return cliente.sucursales.map((s, idx) => ({
      id: idx + 1,
      sucursalId: s.id,
      regionId: s.regionId ?? '',
    }));
  }
  return [{ id: 1, sucursalId: '', regionId: '' }];
}

function focusNextField(current: HTMLElement, form: HTMLFormElement | null) {
  if (!form) return;
  const focusable = Array.from(
    form.querySelectorAll<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button[type="submit"]')
  ).filter((el) => el.tabIndex !== -1);
  const currentIndex = focusable.indexOf(current);
  const next = focusable[currentIndex + 1];
  next?.focus();
}

function handleEnterAdvance(e: KeyboardEvent<HTMLInputElement>, formRef: React.RefObject<HTMLFormElement | null>) {
  if (e.key === 'Enter') {
    e.preventDefault();
    focusNextField(e.currentTarget, formRef.current);
  }
}

export default function ClienteForm({ title, cliente: clienteProp, clienteId, readOnly = false }: ClienteFormProps) {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const { sucursales: sucursalesActivasContexto } = useSucursales();
  const { cliente: clienteCargado, isLoading, error, reload, revalidarSilencioso, clear: limpiarClienteCargado } = useClienteDetalle(clienteId ?? '');
  const cliente = clienteId ? clienteCargado ?? undefined : clienteProp;

  // Solo puntos de venta asignados al usuario. Los inactivos pueden seguir
  // mostrándose si ya forman parte de este cliente; para agregar se ofrecen activos.
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [regiones, setRegiones] = useState<Region[]>([]);
  const [loadingSucursales, setLoadingSucursales] = useState(true);
  const requestSucursales = useRef(0);
  const [tipoCliente, setTipoCliente] = useState<TipoCliente>('persona');
  const [tipoDocumento, setTipoDocumento] = useState('');
  const [condicionIva, setCondicionIva] = useState('');
  const [asignaciones, setAsignaciones] = useState<AsignacionSucursalRegion[]>(() => asignacionesIniciales(clienteProp));
  const [clienteSincronizado, setClienteSincronizado] = useState<Cliente | undefined>(clienteProp);
  const sucursalesActivasKey = useMemo(
    () => sucursalesActivasContexto.map((s) => s.id).sort().join('|'),
    [sucursalesActivasContexto]
  );
  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      const version = ++requestSucursales.current;
      setLoadingSucursales(true);
      try {
        const [lista, listaRegiones] = await Promise.all([
          sucursalClient.obtenerParaAdmin(),
          regionClient.obtenerTodas(true).catch(() => [] as Region[]),
        ]);
        if (!activo || version !== requestSucursales.current) return;
        setSucursales(lista);
        setRegiones(listaRegiones);
        setAsignaciones((prev) => {
          const filtradas = prev.filter((a) => !a.sucursalId || lista.some((sucursal) => sucursal.id === a.sucursalId));
          return filtradas.length > 0 ? filtradas : [{ id: 1, sucursalId: '', regionId: '' }];
        });
      } catch (err) {
        if (!activo || version !== requestSucursales.current) return;
        setSucursales([]);
        setRegiones([]);
        setAsignaciones([{ id: 1, sucursalId: '', regionId: '' }]);
        showError(err instanceof Error ? err.message : 'Error al cargar sucursales');
      } finally {
        if (activo && version === requestSucursales.current) setLoadingSucursales(false);
      }
    };
    const recargarPorAlcance = () => {
      setSucursales([]);
      setRegiones([]);
      void cargar();
    };
    void cargar();
    window.addEventListener('alcance-pdv-revocado', recargarPorAlcance);
    window.addEventListener('focus', recargarPorAlcance);
    return () => {
      activo = false;
      window.removeEventListener('alcance-pdv-revocado', recargarPorAlcance);
      window.removeEventListener('focus', recargarPorAlcance);
    };
  }, [showError, sucursalesActivasKey]);

  const sucursalesActivasDisponibles = useMemo(
    () => sucursales.filter((s) => s.activo && sucursalesActivasContexto.some((actual) => actual.id === s.id)),
    [sucursales, sucursalesActivasContexto]
  );

  const obtenerSucursalesParaFila = useCallback(
    (fila: AsignacionSucursalRegion) => {
      const usadasEnOtras = new Set(
        asignaciones.filter((a) => a.id !== fila.id && a.sucursalId).map((a) => a.sucursalId)
      );
      const activasLibres = sucursalesActivasDisponibles.filter((s) => !usadasEnOtras.has(s.id));
      const actual = fila.sucursalId ? sucursales.find((s) => s.id === fila.sucursalId) : undefined;
      if (actual && !actual.activo && !activasLibres.some((s) => s.id === actual.id)) {
        return [actual, ...activasLibres];
      }
      return activasLibres;
    },
    [asignaciones, sucursales, sucursalesActivasDisponibles]
  );

  const cambiarRegionFila = (filaId: number, nextRegionId: string) => {
    setAsignaciones((prev) =>
      prev.map((fila) => {
        if (fila.id !== filaId) return fila;
        if (!nextRegionId) return { ...fila, regionId: '' };
        const region = regiones.find((r) => r.id === nextRegionId);
        const candidatas = obtenerSucursalesParaFila(fila).filter((s) =>
          region?.sucursales.some((rs) => rs.id === s.id)
        );
        const sucursalSigueValida = fila.sucursalId && candidatas.some((s) => s.id === fila.sucursalId);
        const nextSucursalId = sucursalSigueValida
          ? fila.sucursalId
          : candidatas.length === 1
            ? candidatas[0].id
            : '';
        return { ...fila, regionId: nextRegionId, sucursalId: nextSucursalId };
      })
    );
  };

  const cambiarSucursalFila = (filaId: number, nextSucursalId: string) => {
    setAsignaciones((prev) =>
      prev.map((fila) => {
        if (fila.id !== filaId) return fila;
        if (!nextSucursalId) return { ...fila, sucursalId: '' };
        const candidatas = regiones.filter((r) => r.sucursales.some((s) => s.id === nextSucursalId));
        const regionSigueValida = fila.regionId && candidatas.some((r) => r.id === fila.regionId);
        const nextRegionId = regionSigueValida
          ? fila.regionId
          : candidatas.length === 1
            ? candidatas[0].id
            : '';
        return { ...fila, sucursalId: nextSucursalId, regionId: nextRegionId };
      })
    );
  };

  const agregarFilaAsignacion = () => {
    setAsignaciones((prev) => {
      const nextId = Math.max(0, ...prev.map((a) => a.id)) + 1;
      return [...prev, { id: nextId, sucursalId: '', regionId: '' }];
    });
  };

  const quitarFilaAsignacion = (filaId: number) => {
    setAsignaciones((prev) => {
      const restantes = prev.filter((a) => a.id !== filaId);
      return restantes.length > 0 ? restantes : [{ id: 1, sucursalId: '', regionId: '' }];
    });
  };

  const puedeAgregarSucursal = useMemo(() => {
    const usadas = new Set(asignaciones.map((a) => a.sucursalId).filter(Boolean));
    return sucursalesActivasDisponibles.some((s) => !usadas.has(s.id)) && asignaciones.every((a) => Boolean(a.sucursalId));
  }, [asignaciones, sucursalesActivasDisponibles]);

  const isEditing = Boolean(cliente?.id);
  const formRef = useRef<HTMLFormElement>(null);
  const nombreInputRef = useRef<HTMLInputElement>(null);
  const snapshotRef = useRef<string | null>(null);
  const [hasChanges, setHasChanges] = useState(!isEditing);
  const [inlineEditing, setInlineEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showListaPreciosModal, setShowListaPreciosModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'descuentos'>('info');
  const [totalDescuentos, setTotalDescuentos] = useState<number>(0);
  const [focoRegion, setFocoRegion] = useState(0);
  const isDetailView = Boolean(readOnly && cliente);
  const sucursalesClienteActivas = useMemo(
    () => (cliente?.sucursales ?? []).filter((asociada) => sucursalesActivasContexto.some((sucursal) => sucursal.id === asociada.id)),
    [cliente?.sucursales, sucursalesActivasContexto]
  );
  const revalidacionesLista = useRef(new Map<string, { generation: number; promise: Promise<void> | null }>());
  const revisarRecursoNoDisponible = useCallback((detalle: { clienteId: string; sucursalId: string; generation: number; origen: string }) => {
    if (!clienteId || detalle.clienteId !== clienteId) return Promise.resolve();
    const clave = `${detalle.clienteId}|${detalle.sucursalId}`;
    const existente = revalidacionesLista.current.get(clave);
    if (existente?.promise) return existente.promise;
    if (existente?.generation === detalle.generation) return Promise.resolve();
    const registro = { generation: detalle.generation, promise: null as Promise<void> | null };
    revalidacionesLista.current.set(clave, registro);
    const comprobacion = (async () => {
      try {
        const resultado = await revalidarSilencioso();
        if (resultado.estado === 'obsoleta') return;
        if (!resultado.cliente) limpiarClienteCargado('Cliente no encontrado');
      } catch (err) {
        if (err instanceof CatalogoApiError && (err.status === 404 || err.code === 'RECURSO_NO_DISPONIBLE')) {
          limpiarClienteCargado('El cliente ya no está disponible dentro de tu alcance.');
          return;
        }
        showError(`No se pudo confirmar la disponibilidad del cliente. ${err instanceof Error ? err.message : 'Reintentá manualmente.'}`);
      }
    })();
    registro.promise = comprobacion;
    void comprobacion.finally(() => {
      if (revalidacionesLista.current.get(clave) === registro) registro.promise = null;
    });
    return comprobacion;
  }, [clienteId, revalidarSilencioso, limpiarClienteCargado, showError]);

  const serializeForm = (): string => {
    if (!formRef.current) return '';
    const formData = new FormData(formRef.current);
    const entries = Array.from(formData.entries()).map(([k, v]) => [k, String(v)]);
    entries.push(['tipoCliente', tipoCliente]);
    entries.push(['tipoDocumento', tipoDocumento]);
    entries.push(['condicionIva', condicionIva]);
    entries.push([
      'asignaciones',
      asignaciones
        .map((a) => `${a.sucursalId}:${a.regionId}`)
        .sort()
        .join(','),
    ]);
    entries.sort(([a], [b]) => a.localeCompare(b));
    return JSON.stringify(entries);
  };

  const checkForChanges = () => {
    if (!isEditing) return;
    setHasChanges(serializeForm() !== snapshotRef.current);
  };

  if (cliente !== clienteSincronizado) {
    setClienteSincronizado(cliente);
    if (cliente) {
      setTipoCliente(cliente.tipoCliente ?? 'persona');
      setTipoDocumento(cliente.tipoDocumento ?? '');
      setCondicionIva(cliente.condicionIva ?? '');
      setAsignaciones(asignacionesIniciales(cliente));
      setHasChanges(false);
    }
  }

  useEffect(() => {
    if (!readOnly || inlineEditing) nombreInputRef.current?.focus();
  }, [readOnly, inlineEditing]);

  useEffect(() => {
    if (isEditing && cliente) {
      snapshotRef.current = serializeForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente]);

  useEffect(() => {
    if (isEditing && snapshotRef.current !== null) {
      checkForChanges();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipoCliente, tipoDocumento, condicionIva, asignaciones]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;

    const formData = new FormData(e.currentTarget);
    const texto = (campo: string) => {
      const value = formData.get(campo);
      const trimmed = typeof value === 'string' ? value.trim() : '';
      return trimmed || null;
    };

    const nombre = texto('nombre');
    if (!nombre) {
      const message = 'El nombre del cliente es obligatorio.';
      setSubmitError(message);
      showError(message);
      return;
    }

    const asignacionesConSucursal = asignaciones.filter((a) => Boolean(a.sucursalId));
    if (!isEditing) {
      if (asignacionesConSucursal.length === 0) {
        const message = 'Seleccioná al menos una sucursal para el cliente.';
        setSubmitError(message);
        showError(message);
        return;
      }
      if (asignaciones.some((a) => !a.sucursalId || !a.regionId)) {
        const message = 'Seleccioná una sucursal y una región para el cliente.';
        setSubmitError(message);
        showError(message);
        return;
      }
    } else {
      const asignacionesOriginales = asignacionesIniciales(cliente);
      const cambioAsignaciones =
        asignacionesConSucursal.length !== asignacionesOriginales.length ||
        asignacionesConSucursal.some(
          (a, i) =>
            a.sucursalId !== asignacionesOriginales[i]?.sucursalId ||
            a.regionId !== asignacionesOriginales[i]?.regionId
        );
      if (asignacionesConSucursal.length === 0) {
        const message = 'El cliente debe conservar al menos una sucursal asociada.';
        setSubmitError(message);
        showError(message);
        return;
      }
      if (cambioAsignaciones && asignacionesConSucursal.some((a) => !a.regionId)) {
        const message = 'Seleccioná una región para cada sucursal del cliente.';
        setSubmitError(message);
        showError(message);
        return;
      }
    }

    const sucursalIds = asignacionesConSucursal.map((a) => a.sucursalId);
    const regionesPorSucursal = asignacionesConSucursal
      .filter((a) => Boolean(a.regionId))
      .map((a) => ({ sucursal_id: a.sucursalId, region_id: a.regionId }));

    const body = {
      nombre,
      tipo_cliente:          tipoCliente,
      razon_social:          texto('razonSocial'),
      nombre_contacto:       texto('nombreContacto'),
      sucursal_ids:          sucursalIds,
      ...(regionesPorSucursal.length > 0 ? { regiones_por_sucursal: regionesPorSucursal } : {}),
      tipo_documento:        tipoDocumento || null,
      nro_documento:         texto('nroDocumento'),
      condicion_iva:         condicionIva.trim() || null,
      email:                 texto('email'),
      telefono:              texto('telefono'),
      direccion:             texto('direccion'),
      localidad:             texto('localidad'),
      provincia:             texto('provincia'),
      codigo_postal:         texto('codigoPostal'),
      descuento_porcentaje:  parseNum(formData.get('descuentoPorcentaje'), 2),
      observaciones:         texto('observaciones'),
      activo:                formData.get('activo') === 'true',
    };

    try {
      savingRef.current = true;
      setIsSaving(true);
      setSubmitError(null);
      if (isEditing) {
        const resultado = await clienteClient.actualizar(cliente!.id, body);
        if (resultado.accesoRevocado) {
          limpiarClienteCargado('Ya no tenés puntos de venta asociados a este cliente.');
          setAsignaciones([{ id: 1, sucursalId: '', regionId: '' }]);
          setTotalDescuentos(0);
          setShowListaPreciosModal(false);
          setActiveTab('info');
          showSuccess('Se guardaron los cambios. Ya no tenés puntos de venta asociados a este cliente.');
          router.push('/clientes');
          return;
        }
        if (readOnly) {
          await reload();
          setInlineEditing(false);
        } else {
          router.push(`/clientes/${cliente!.id}`);
        }
        showSuccess('Cliente actualizado correctamente.');
      } else {
        await clienteClient.crear(body);
        router.push('/clientes');
        showSuccess('Cliente creado correctamente.');
      }
    } catch (err) {
      console.error('Error al guardar cliente:', err);
      if (isEditing && err instanceof CatalogoApiError && err.code === 'RECURSO_NO_DISPONIBLE') {
        showError(err.message);
        router.push('/clientes');
        return;
      }
      const message = err instanceof Error ? err.message : 'No se pudo guardar el cliente. Intenta nuevamente.';
      setSubmitError(message);
      showError(message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const cancelInlineEdit = () => {
    if (!cliente) return;
    setTipoCliente(cliente.tipoCliente ?? 'persona');
    setTipoDocumento(cliente.tipoDocumento ?? '');
    setCondicionIva(cliente.condicionIva ?? '');
    setAsignaciones(asignacionesIniciales(cliente));
    setHasChanges(false);
    setSubmitError(null);
    setInlineEditing(false);
  };

  const handleDelete = async () => {
    if (!cliente || isDeleting) return;
    try {
      setIsDeleting(true);
      await clienteClient.eliminar(cliente.id);
      showSuccess('Cliente dado de baja correctamente.');
      router.push('/clientes');
    } catch (err) {
      if (err instanceof CatalogoApiError && err.code === 'RECURSO_NO_DISPONIBLE') {
        showError(err.message);
        router.push('/clientes');
        return;
      }
      showError(err instanceof Error ? err.message : 'No se pudo dar de baja el cliente.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (clienteId && isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.pageTitle}>{title}</h1>
        <Card>
          <p>Cargando cliente...</p>
        </Card>
      </div>
    );
  }

  if (clienteId && (error || !cliente)) {
    return (
      <div className={styles.page}>
        <h1 className={styles.pageTitle}>{title}</h1>
        <Card>
          <p>{error ?? 'Cliente no encontrado'}</p>
          <Button variant="secondary" onClick={() => router.push('/clientes')}>
            Volver al listado
          </Button>
        </Card>
      </div>
    );
  }

  // `condicion_iva` es texto libre en la base: si el cliente ya tiene una condición
  // que no está entre las habituales, se agrega como opción para no perderla al editar.
  const condicionIvaOptions = [
    { value: '', label: 'Sin especificar' },
    ...CONDICIONES_IVA.map((c) => ({ value: c, label: c })),
    ...(condicionIva && !CONDICIONES_IVA.includes(condicionIva)
      ? [{ value: condicionIva, label: condicionIva }]
      : []),
  ];

  const renderFormContent = (isInline: boolean) => (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onChange={checkForChanges}
      className={styles.form}
      key={cliente?.id ?? 'nuevo'}
    >
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>
          Sucursal y región{!isEditing && <span className={styles.requiredMark}>*</span>}
        </h2>
        {isEditing && <p className={styles.scopeHint}>Los cambios comerciales del cliente y sus descuentos son comunes para la empresa. Acá podés administrar solo los puntos de venta asignados a tu usuario; si quitás el último punto visible, perderás acceso al cliente.</p>}
        <div className={styles.sucursalesPicker}>
          {asignaciones.map((fila) => {
            const sucursalesParaFila = obtenerSucursalesParaFila(fila);
            const regionElegida = fila.regionId ? regiones.find((r) => r.id === fila.regionId) : undefined;
            const regionesDeSucursal = fila.sucursalId
              ? regiones.filter((r) => r.sucursales.some((s) => s.id === fila.sucursalId))
              : [];
            const regionesVisibles = fila.sucursalId && !fila.regionId
              ? regionesDeSucursal
              : regiones.filter((r) => sucursalesParaFila.some((s) => r.sucursales.some((rs) => rs.id === s.id)));
            const regionGuardada = fila.regionId && !regionesVisibles.some((r) => r.id === fila.regionId)
              ? [{
                  value: fila.regionId,
                  label: cliente?.sucursales.find((s) => s.id === fila.sucursalId)?.regionNombre ?? 'Región asignada',
                }]
              : [];
            const regionOptions = [
              ...regionGuardada,
              ...regionesVisibles.map((r) => ({ value: r.id, label: r.nombre })),
            ];

            const sucursalesVisibles = fila.regionId && !fila.sucursalId && regionElegida
              ? sucursalesParaFila.filter((s) => regionElegida.sucursales.some((rs) => rs.id === s.id))
              : sucursalesParaFila;
            const sucursalOptions = sucursalesVisibles.map((s) => ({ value: s.id, label: s.nombre }));

            const sinRegionesEnSucursal = !loadingSucursales && Boolean(fila.sucursalId) && regionesDeSucursal.length === 0 && !fila.regionId;
            const sinSucursalesEnRegion = !loadingSucursales && Boolean(fila.regionId) && !fila.sucursalId && sucursalesVisibles.length === 0;

            return (
              <div key={fila.id} className={styles.asignacionFila}>
                <Combobox
                  label="Región"
                  options={regionOptions}
                  value={fila.regionId}
                  onChange={(val) => cambiarRegionFila(fila.id, val)}
                  placeholder="Seleccionar región"
                  disabled={isSaving}
                  loading={loadingSucursales}
                  required
                  tabIndex={1}
                />
                <Combobox
                  label="Sucursal"
                  options={sucursalOptions}
                  value={fila.sucursalId}
                  onChange={(val) => cambiarSucursalFila(fila.id, val)}
                  placeholder="Seleccionar sucursal"
                  disabled={isSaving}
                  loading={loadingSucursales}
                  required
                  tabIndex={1}
                />
                {asignaciones.length > 1 && (
                  <button
                    type="button"
                    className={styles.btnQuitarFila}
                    aria-label={`Quitar sucursal ${sucursales.find((s) => s.id === fila.sucursalId)?.nombre ?? ''}`.trim()}
                    onClick={() => quitarFilaAsignacion(fila.id)}
                    disabled={isSaving}
                  >
                    <X size={14} />
                  </button>
                )}
                {sinRegionesEnSucursal && (
                  <p className={styles.asignacionAviso}>
                    Esta sucursal no tiene regiones activas asignadas. Configurá una en Configuración → Regiones.
                  </p>
                )}
                {sinSucursalesEnRegion && (
                  <p className={styles.asignacionAviso}>
                    Esta región no tiene sucursales disponibles para agregar.
                  </p>
                )}
              </div>
            );
          })}

          {puedeAgregarSucursal && (
            <button
              type="button"
              className={styles.btnAgregarSucursal}
              onClick={agregarFilaAsignacion}
              disabled={isSaving}
            >
              <Plus size={14} aria-hidden="true" /> Agregar otra sucursal
            </button>
          )}
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Identificación</h2>
        <div className={styles.grid}>
          <Input
            ref={nombreInputRef}
            label="Nombre"
            name="nombre"
            defaultValue={cliente?.nombre}
            placeholder="Ej: Juan Pérez"
            required
            tabIndex={1}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Combobox
            label="Tipo de cliente"
            options={TIPOS_CLIENTE}
            value={tipoCliente}
            onChange={(val) => {
              setTipoCliente(val as TipoCliente);
              checkForChanges();
            }}
            placeholder="Seleccionar tipo"
            tabIndex={2}
          />
          <Input
            label="Razón social"
            name="razonSocial"
            defaultValue={cliente?.razonSocial}
            placeholder="Ej: Seguridad Total SRL"
            tabIndex={3}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Input
            label="Nombre de contacto"
            name="nombreContacto"
            defaultValue={cliente?.nombreContacto}
            placeholder="Ej: María González"
            tabIndex={4}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Datos fiscales</h2>
        <div className={`${styles.grid} ${styles.gridWide}`}>
          <Combobox
            label="Tipo de documento"
            options={[
              { value: '', label: 'Sin especificar' },
              ...TIPOS_DOCUMENTO.map((t) => ({ value: t, label: t })),
            ]}
            value={tipoDocumento}
            onChange={(val) => {
              setTipoDocumento(val);
              checkForChanges();
            }}
            placeholder="Sin especificar"
            tabIndex={6}
          />
          <Input
            label="N° de documento"
            name="nroDocumento"
            defaultValue={cliente?.nroDocumento}
            placeholder="Ej: 30123456"
            tabIndex={7}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Combobox
            label="Condición IVA"
            options={condicionIvaOptions}
            value={condicionIva}
            onChange={(val) => {
              setCondicionIva(val);
              checkForChanges();
            }}
            placeholder="Seleccionar condición"
            tabIndex={8}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Contacto</h2>
        <div className={styles.grid}>
          <Input
            label="Email"
            name="email"
            type="email"
            defaultValue={cliente?.email}
            placeholder="Ej: cliente@empresa.com"
            tabIndex={9}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Input
            label="Teléfono"
            name="telefono"
            defaultValue={cliente?.telefono}
            placeholder="Ej: 11 5566-7788"
            tabIndex={10}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Domicilio</h2>
        <div className={`${styles.grid} ${styles.gridWide}`}>
          <Input
            label="Dirección"
            name="direccion"
            defaultValue={cliente?.direccion}
            placeholder="Ej: Av. Siempreviva 742"
            tabIndex={11}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Input
            label="Localidad"
            name="localidad"
            defaultValue={cliente?.localidad}
            placeholder="Ej: La Plata"
            tabIndex={12}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <ProvinciaSelect key={`${cliente?.id ?? 'nuevo'}:${cliente?.provincia ?? ''}`} valorAnterior={cliente?.provincia} disabled={isSaving} tabIndex={13} />
          <Input
            label="Código postal"
            name="codigoPostal"
            defaultValue={cliente?.codigoPostal}
            placeholder="Ej: 1900"
            tabIndex={14}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Comercial y estado</h2>
        <div className={styles.grid}>
          <Input
            label="Descuento habitual (%)"
            name="descuentoPorcentaje"
            type="number"
            min="0"
            max="100"
            step="0.01"
            defaultValue={cliente?.descuentoPorcentaje ?? undefined}
            placeholder="Ej: 10"
            tabIndex={15}
            onKeyDown={(e) => handleEnterAdvance(e, formRef)}
          />
          <Select label="Estado" name="activo" defaultValue={cliente ? String(cliente.activo) : 'true'} tabIndex={16}>
            <option value="true">Activo</option>
            <option value="false">Inactivo</option>
          </Select>
        </div>
        <div className={styles.descriptionField}>
          <label htmlFor="observaciones">Observaciones</label>
          <textarea
            id="observaciones"
            name="observaciones"
            defaultValue={cliente?.observaciones}
            placeholder="Notas internas sobre el cliente"
            rows={3}
            tabIndex={17}
          />
        </div>
      </div>

      <div className={styles.actions}>
        <Button
          type="button"
          variant="secondary"
          onClick={isInline ? cancelInlineEdit : () => router.push('/clientes')}
          disabled={isSaving}
          tabIndex={19}
        >
          Cancelar
        </Button>
        <BotonConMotivo
          type="submit"
          variant="primary"
          disabled={isSaving}
          motivo={isEditing && !hasChanges ? SIN_CAMBIOS : undefined}
          tabIndex={18}
        >
          {isSaving ? 'Guardando...' : isInline ? 'Guardar cambios' : 'Guardar'}
        </BotonConMotivo>
      </div>
      {submitError && <p className={styles.validationError} role="alert">{submitError}</p>}
    </form>
  );

  if (isDetailView && cliente) {
    const text = (value?: string) => value || '—';

    return (
      <div className={`${styles.page} ${styles.pageDetail}`}>
        <button type="button" className={styles.backLink} onClick={() => router.push('/clientes')}>
          <ArrowLeft size={16} />
          <span>Volver a clientes</span>
        </button>

        {/* Hero Header del Cliente */}
        <div className={styles.heroCard}>
          <div className={styles.heroMain}>
            <div className={styles.heroTitleRow}>
              <h1 className={styles.heroTitle}>{cliente.nombre}</h1>
              <Badge variant={cliente.activo ? 'success' : 'neutral'}>
                {cliente.activo ? 'Activo' : 'Inactivo'}
              </Badge>
              <Badge variant="neutral">
                {tipoClienteLabel(cliente.tipoCliente)}
              </Badge>
            </div>

            <div className={styles.heroMetaRow}>
              {cliente.razonSocial && cliente.razonSocial !== cliente.nombre && (
                <span className={styles.heroMetaItem}>
                  <span className={styles.heroMetaLabel}>Razón Social:</span> {cliente.razonSocial}
                </span>
              )}
              {cliente.nroDocumento && (
                <span className={styles.heroMetaItem}>
                  <span className={styles.heroMetaLabel}>{cliente.tipoDocumento || 'Documento'}:</span>{' '}
                  {cliente.nroDocumento}
                </span>
              )}
              {cliente.descuentoPorcentaje != null && cliente.descuentoPorcentaje > 0 && (
                <span className={styles.heroDiscountBadge}>
                  Desc. habitual: <strong>{formatPorcentaje(cliente.descuentoPorcentaje)}</strong>
                </span>
              )}
              {cliente.sucursales.length > 0 && (
                <span className={styles.heroMetaItem}>
                  <span className={styles.heroMetaLabel}>Sucursales:</span>{' '}
                  {cliente.sucursales.map((s) => (s.regionNombre ? `${s.nombre} (${s.regionNombre})` : s.nombre)).join(', ')}
                </span>
              )}
            </div>
          </div>

          <div className={styles.heroActions}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowListaPreciosModal(true)}
              disabled={!cliente.activo || sucursalesClienteActivas.length === 0}
              title={!cliente.activo
                ? 'El cliente está inactivo. Reactivalo para consultar o exportar su lista de precios.'
                : sucursalesClienteActivas.length === 0
                  ? 'El cliente no tiene puntos de venta activos disponibles.'
                  : 'Ver los precios finales del cliente y exportarlos en PDF o Excel'}
            >
              <FileDown size={16} style={{ marginRight: '0.4rem' }} />
              Ver lista de precios
            </Button>
            {cliente.activo && (
              <Button
                type="button"
                variant="dangerOutline"
                onClick={() => setShowDeleteConfirmation(true)}
              >
                <Trash2 size={15} aria-hidden="true" />
                Dar de baja
              </Button>
            )}
          </div>
        </div>

        {/* Pestañas de Navegación */}
        <nav className={styles.mainTabsBar} role="tablist" aria-label="Secciones del cliente">
          <button
            type="button"
            className={`${styles.mainTabBtn} ${activeTab === 'info' ? styles.mainTabBtnActive : ''}`}
            onClick={() => setActiveTab('info')}
            role="tab"
            aria-selected={activeTab === 'info'}
            id="tab-info"
          >
            <User size={16} />
            <span>Información del Cliente</span>
          </button>

          <button
            type="button"
            className={`${styles.mainTabBtn} ${activeTab === 'descuentos' ? styles.mainTabBtnActive : ''}`}
            onClick={() => setActiveTab('descuentos')}
            role="tab"
            aria-selected={activeTab === 'descuentos'}
            id="tab-descuentos"
          >
            <Percent size={16} />
            <span>Descuentos del cliente</span>
            {totalDescuentos > 0 && (
              <span className={`${styles.tabBadge} ${styles.tabBadgeHighlight}`}>{totalDescuentos}</span>
            )}
          </button>
        </nav>

        {/* Tab 1: Información del Cliente */}
        {activeTab === 'info' && (
          <div className={styles.tabContentFade} role="tabpanel" aria-labelledby="tab-info">
            {inlineEditing ? (
              <div className={styles.editSectionCard}>
                <div className={styles.editSectionHeader}>
                  <div>
                    <h2 className={styles.tabSectionTitle}>Editar Información del Cliente</h2>
                    <p className={styles.tabSectionSubtitle}>
                      Modificá los datos generales, fiscales y comerciales de este cliente.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={cancelInlineEdit}
                    disabled={isSaving}
                  >
                    Cancelar
                  </Button>
                </div>
                {renderFormContent(true)}
              </div>
            ) : (
              <>
                <div className={styles.tabHeaderActionRow}>
                  <div>
                    <h2 className={styles.tabSectionTitle}>Datos del Cliente</h2>
                    <p className={styles.tabSectionSubtitle}>
                      Información societaria, fiscal, canales de contacto y domicilio registrados.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setInlineEditing(true)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    Editar información
                  </Button>
                </div>

                <div className={styles.infoCardsGrid}>
                  {/* Tarjeta 1: Identificación y Fiscal */}
                  <div className={styles.categoryCard}>
                    <div className={styles.categoryCardHeader}>
                      <div className={styles.categoryCardIcon}>
                        <Building2 size={16} />
                      </div>
                      <div>
                        <h2 className={styles.categoryCardTitle}>Identificación y Fiscal</h2>
                        <p className={styles.categoryCardSubtitle}>Datos societarios y tributarios</p>
                      </div>
                    </div>

                    <div className={styles.detailGrid2Col}>
                      <DetailField label="Nombre comercial">{text(cliente.nombre)}</DetailField>
                      <DetailField label="Razón social">{text(cliente.razonSocial)}</DetailField>
                      <DetailField label="Tipo de cliente">{tipoClienteLabel(cliente.tipoCliente)}</DetailField>
                      <DetailField label="Condición IVA">{text(cliente.condicionIva)}</DetailField>
                      <DetailField label="Tipo de documento">{text(cliente.tipoDocumento)}</DetailField>
                      <DetailField label="N° de documento">{text(cliente.nroDocumento)}</DetailField>
                      <DetailField label="Descuento habitual">
                        {cliente.descuentoPorcentaje != null ? formatPorcentaje(cliente.descuentoPorcentaje) : '—'}
                      </DetailField>
                      <DetailField label="Estado">
                        <Badge variant={cliente.activo ? 'success' : 'neutral'}>
                          {cliente.activo ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </DetailField>
                    </div>
                  </div>

                  {/* Tarjeta 2: Contacto y Ubicación */}
                  <div className={styles.categoryCard}>
                    <div className={styles.categoryCardHeader}>
                      <div className={styles.categoryCardIcon}>
                        <MapPin size={16} />
                      </div>
                      <div>
                        <h2 className={styles.categoryCardTitle}>Contacto y Ubicación</h2>
                        <p className={styles.categoryCardSubtitle}>Canales de comunicación y domicilio</p>
                      </div>
                    </div>

                    <div className={styles.detailGrid2Col}>
                      <DetailField label="Persona de contacto">{text(cliente.nombreContacto)}</DetailField>
                      <DetailField label="Email">{text(cliente.email)}</DetailField>
                      <DetailField label="Teléfono">{text(cliente.telefono)}</DetailField>
                      <DetailField label="Dirección">{text(cliente.direccion)}</DetailField>
                      <DetailField label="Localidad">{text(cliente.localidad)}</DetailField>
                      <DetailField label="Provincia">{text(cliente.provincia)}</DetailField>
                      <DetailField label="Código postal">{text(cliente.codigoPostal)}</DetailField>
                      <DetailField label="Sucursales asignadas">
                        {cliente.sucursales.length > 0 ? (
                          <div className={styles.sucursalChipsList}>
                            {cliente.sucursales.map((s) => (
                              <span key={s.id} className={styles.sucursalChip}>
                                {s.regionNombre ? `${s.nombre} · ${s.regionNombre}` : s.nombre}
                              </span>
                            ))}
                          </div>
                        ) : '—'}
                      </DetailField>
                    </div>
                  </div>
                </div>

                {/* Observaciones si las tiene */}
                {cliente.observaciones && (
                  <div className={styles.observacionesCard}>
                    <h3 className={styles.observacionesTitle}>Observaciones / Notas internas</h3>
                    <p className={styles.observacionesText}>{cliente.observaciones}</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 2: Descuentos del cliente */}
        <div
          style={{ display: activeTab === 'descuentos' ? 'block' : 'none' }}
          role="tabpanel"
          aria-labelledby="tab-descuentos"
        >
          <ClienteDescuentos
            clienteId={cliente.id}
            sucursales={sucursalesClienteActivas}
            descuentoHabitual={cliente.descuentoPorcentaje}
            onTotalDescuentosChange={setTotalDescuentos}
            clienteActivo={cliente.activo}
            visible={activeTab === 'descuentos' && !showListaPreciosModal}
            onRecursoNoDisponible={revisarRecursoNoDisponible}
            focoRegion={focoRegion}
          />
        </div>

        {/* Modales */}
        {showDeleteConfirmation && (
          <ConfirmActionModal
            title={`¿Dar de baja a ${cliente.nombre}?`}
            description="El cliente queda inactivo: no va a aparecer para cargar ventas ni para armar su lista de precios. No se borra nada: sus datos, descuentos e historial se conservan. Podés reactivarlo cuando quieras con Editar → Estado: Activo."
            confirmLabel="Dar de baja"
            isConfirming={isDeleting}
            onConfirm={handleDelete}
            onClose={() => setShowDeleteConfirmation(false)}
          />
        )}
        {showListaPreciosModal && (
          <ClienteListaPreciosModal
            isOpen={showListaPreciosModal}
            onClose={() => setShowListaPreciosModal(false)}
            clienteId={cliente.id}
            clienteNombre={cliente.nombre}
            clienteRazonSocial={cliente.razonSocial}
            clienteNroDocumento={cliente.nroDocumento}
            descuentoHabitual={cliente.descuentoPorcentaje}
            clienteActivo={cliente.activo}
            sucursales={sucursalesClienteActivas}
            onRecursoNoDisponible={revisarRecursoNoDisponible}
            onAsignarRegion={() => {
              setShowListaPreciosModal(false);
              setActiveTab('descuentos');
              setFocoRegion((n) => n + 1);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{title}</h1>

      <Card>
        {renderFormContent(false)}
      </Card>
    </div>
  );
}
