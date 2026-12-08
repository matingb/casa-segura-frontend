'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  Building2,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  Kanban,
  List,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Store,
  Truck,
} from 'lucide-react';
import Button from '../../../../../components/ui/Button/Button';
import { useToast } from '../../../../../context/ToastContext';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import type {
  CantidadLineaInput,
  ContextoActivoReposicion,
  ContextoUsuarioReposicion,
  DemandaProductoCompras,
  EstadoLogisticoPedido,
  LoteCompraRequest,
  LoteCompraResultado,
  LoteTrasladoRequest,
  NivelUrgencia,
  OrdenReposicion,
  PedidoReposicion,
  PedidoReposicionActualizarInput,
  PedidoReposicionCrearInput,
} from '../../../../../lib/types/PedidoReposicion';
import {
  ESTADOS_FILTRO_POR_DEFECTO,
  ETIQUETA_URGENCIA,
  filtrarPedidosPorEstados,
  guardarContextoReposicionSesion,
  leerContextoReposicionSesion,
  type ModoLoteCompras,
  ordenarPedidos,
  PESO_URGENCIA,
  resolverContextoActivoValido,
} from '../../_lib/logicaReposicion';
import AsignacionLoteModal from '../AsignacionLoteModal/AsignacionLoteModal';
import CantidadLineasModal, {
  type ModoCantidadLineas,
} from '../CantidadLineasModal/CantidadLineasModal';
import ComprasAgregadasTabla from '../ComprasAgregadasTabla/ComprasAgregadasTabla';
import FiltroEstadosDropdown from '../FiltroEstadosDropdown/FiltroEstadosDropdown';
import PedidoModal from '../PedidoModal/PedidoModal';
import PedidosBoard from '../PedidosBoard/PedidosBoard';
import PedidosLista from '../PedidosLista/PedidosLista';
import styles from './PedidosReposicionWorkspace.module.css';

type VistaSubTabCentral = 'pedidos' | 'compras';
type ModoVistaPedidos = 'lista' | 'board';

export default function PedidosReposicionWorkspace() {
  const router = useRouter();
  const { showSuccess, showError } = useToast();

  const [contextoUsuario, setContextoUsuario] = useState<ContextoUsuarioReposicion | null>(null);
  const [contextoActivo, setContextoActivo] = useState<ContextoActivoReposicion>({
    modo: 'pdv',
  });
  const [contextoListo, setContextoListo] = useState(false);

  const [vistaCentral, setVistaCentral] = useState<VistaSubTabCentral>('pedidos');
  const [vistaPedidos, setVistaPedidos] = useState<ModoVistaPedidos>('lista');

  const [pedidos, setPedidos] = useState<PedidoReposicion[]>([]);
  const [compras, setCompras] = useState<DemandaProductoCompras[]>([]);
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  // Filtros y orden
  const [busqueda, setBusqueda] = useState('');
  const [filtroSucursalId, setFiltroSucursalId] = useState('');
  const [filtroUrgencia, setFiltroUrgencia] = useState<NivelUrgencia | ''>('');
  const [estadosSeleccionados, setEstadosSeleccionados] = useState<EstadoLogisticoPedido[]>(() => [
    ...ESTADOS_FILTRO_POR_DEFECTO,
  ]);
  const [orden, setOrden] = useState<OrdenReposicion>('fecha');
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});

  // Selección en Compras
  const [seleccionadosCompras, setSeleccionadosCompras] = useState<string[]>([]);
  const [modalLoteModo, setModalLoteModo] = useState<ModoLoteCompras | null>(null);
  const [ultimaCompraCreada, setUltimaCompraCreada] = useState<LoteCompraResultado | null>(null);

  // Modales de Pedido y líneas
  const [pedidoModalAbierto, setPedidoModalAbierto] = useState(false);
  const [pedidoEditando, setPedidoEditando] = useState<PedidoReposicion | null>(null);
  const [modalCantidad, setModalCantidad] = useState<{
    modo: ModoCantidadLineas;
    pedido: PedidoReposicion;
  } | null>(null);
  const [procesandoAccion, setProcesandoAccion] = useState(false);

  // 1. Cargar contexto del usuario al montar
  const cargarContextoInicial = useCallback(async () => {
    setCargandoDatos(true);
    setErrorCarga(null);
    try {
      const ctx = await pedidoReposicionClient.obtenerContexto();
      const preferido = leerContextoReposicionSesion();
      const resuelto = resolverContextoActivoValido(ctx, preferido);
      setContextoUsuario(ctx);
      setContextoActivo(resuelto);
      guardarContextoReposicionSesion(resuelto);
      setContextoListo(true);
    } catch (err) {
      setErrorCarga(
        err instanceof Error ? err.message : 'No se pudo cargar el contexto de reposición.'
      );
      setCargandoDatos(false);
    }
  }, []);

  useEffect(() => {
    void cargarContextoInicial();
  }, [cargarContextoInicial]);

  const esCentral = Boolean(
    contextoUsuario?.tieneAccesoCentral && contextoActivo.modo === 'central'
  );

  // 2. Cargar pedidos (y compras agregadas si opera como Central)
  const recargarDatos = useCallback(async () => {
    if (!contextoListo || !contextoUsuario) return;
    setCargandoDatos(true);
    setErrorCarga(null);
    try {
      const esModoCentral =
        contextoUsuario.tieneAccesoCentral && contextoActivo.modo === 'central';

      if (esModoCentral) {
        const [listaPedidos, listaCompras] = await Promise.all([
          pedidoReposicionClient.obtenerTodos({
            contexto: contextoActivo,
            orden,
          }),
          pedidoReposicionClient.obtenerComprasAgregadas({
            orden,
          }),
        ]);
        setPedidos(listaPedidos);
        setCompras(listaCompras);
      } else {
        const listaPedidos = await pedidoReposicionClient.obtenerTodos({
          contexto: contextoActivo,
          orden,
        });
        setPedidos(listaPedidos);
        setCompras([]);
      }
    } catch (err) {
      setErrorCarga(
        err instanceof Error ? err.message : 'No se pudieron cargar los pedidos de reposición.'
      );
    } finally {
      setCargandoDatos(false);
    }
  }, [contextoListo, contextoUsuario, contextoActivo, orden]);

  useEffect(() => {
    if (!contextoListo) return;
    void recargarDatos();
  }, [contextoListo, recargarDatos]);

  // Al cambiar de contexto operativo, limpiar selección de Compras y forzar pestaña válida
  const cambiarContextoOperativo = (valor: string) => {
    if (!contextoUsuario) return;
    let siguiente: ContextoActivoReposicion;
    if (valor === 'central' && contextoUsuario.tieneAccesoCentral) {
      siguiente = { modo: 'central' };
    } else if (valor.startsWith('pdv:')) {
      const sucursalId = valor.slice(4);
      siguiente = { modo: 'pdv', contextoSucursalId: sucursalId };
    } else {
      return;
    }
    setContextoActivo(siguiente);
    guardarContextoReposicionSesion(siguiente);
    setSeleccionadosCompras([]);
    setFiltroSucursalId('');
    if (siguiente.modo === 'pdv') {
      setVistaCentral('pedidos');
    }
  };

  // Filtrado de pedidos (base antes de estados para calcular conteos duales precisos)
  const pedidosFiltradosBase = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return pedidos.filter((p) => {
      if (esCentral && filtroSucursalId && p.sucursalId !== filtroSucursalId) {
        return false;
      }
      if (filtroUrgencia && p.urgencia !== filtroUrgencia) {
        return false;
      }
      if (q) {
        const coincideCabecera =
          p.numero.toLowerCase().includes(q) ||
          p.sucursalNombre.toLowerCase().includes(q) ||
          p.productoNombre.toLowerCase().includes(q) ||
          p.productoCodigo.toLowerCase().includes(q);
        const coincideItem = (p.items ?? []).some(
          (it) =>
            it.productoNombre.toLowerCase().includes(q) ||
            it.productoCodigo.toLowerCase().includes(q)
        );
        if (!coincideCabecera && !coincideItem) return false;
      }
      return true;
    });
  }, [pedidos, esCentral, filtroSucursalId, filtroUrgencia, busqueda]);

  const pedidosVisibles = useMemo(() => {
    const porEstado = filtrarPedidosPorEstados(pedidosFiltradosBase, estadosSeleccionados);
    return ordenarPedidos(porEstado, orden);
  }, [pedidosFiltradosBase, estadosSeleccionados, orden]);

  // Filtrado y orden de Compras agregadas
  const comprasVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const filtradas = compras.filter((c) => {
      if (filtroSucursalId && !c.lineas.some((l) => l.sucursalId === filtroSucursalId)) {
        return false;
      }
      if (filtroUrgencia && !c.lineas.some((l) => l.urgencia === filtroUrgencia)) {
        return false;
      }
      if (q) {
        const coincideProducto =
          c.productoCodigo.toLowerCase().includes(q) ||
          c.productoNombre.toLowerCase().includes(q) ||
          (c.productoMarca ?? '').toLowerCase().includes(q);
        const coincideLinea = c.lineas.some(
          (l) =>
            l.pedidoNumero.toLowerCase().includes(q) ||
            l.sucursalNombre.toLowerCase().includes(q)
        );
        if (!coincideProducto && !coincideLinea) return false;
      }
      return true;
    });

    return [...filtradas].sort((a, b) => {
      if (orden === 'prioridad') {
        const diffUrg = PESO_URGENCIA[b.urgenciaMaxima] - PESO_URGENCIA[a.urgenciaMaxima];
        if (diffUrg !== 0) return diffUrg;
      }
      const diffFecha =
        new Date(a.fechaMasAntigua).getTime() - new Date(b.fechaMasAntigua).getTime();
      if (diffFecha !== 0) return diffFecha;
      return a.productoNombre.localeCompare(b.productoNombre);
    });
  }, [compras, filtroSucursalId, filtroUrgencia, busqueda, orden]);

  // Mantener seleccionadosCompras sincronizados con productos existentes en compras
  useEffect(() => {
    const idsExistentes = new Set(compras.map((c) => c.productoId));
    setSeleccionadosCompras((prev) => {
      const depurados = prev.filter((id) => idsExistentes.has(id));
      return depurados.length === prev.length ? prev : depurados;
    });
  }, [compras]);

  const demandasSeleccionadas = useMemo(() => {
    const setIds = new Set(seleccionadosCompras);
    return compras.filter((c) => setIds.has(c.productoId));
  }, [compras, seleccionadosCompras]);

  const demandasSeleccionadasConStock = useMemo(
    () => demandasSeleccionadas.filter((c) => c.stockCentralDisponible > 0),
    [demandasSeleccionadas]
  );

  const todosColapsados = useMemo(
    () => pedidosVisibles.length > 0 && pedidosVisibles.every((p) => Boolean(colapsados[p.id])),
    [pedidosVisibles, colapsados]
  );

  const toggleColapsarTodos = () => {
    if (todosColapsados) {
      setColapsados({});
    } else {
      const siguiente: Record<string, boolean> = {};
      for (const p of pedidosVisibles) {
        siguiente[p.id] = true;
      }
      setColapsados(siguiente);
    }
  };

  const toggleColapsoPedido = (pedidoId: string) => {
    setColapsados((prev) => ({ ...prev, [pedidoId]: !prev[pedidoId] }));
  };

  const toggleProductoCompras = (productoId: string) => {
    setSeleccionadosCompras((prev) =>
      prev.includes(productoId) ? prev.filter((id) => id !== productoId) : [...prev, productoId]
    );
  };

  const toggleTodosCompras = (productoIds: string[]) => {
    const setActual = new Set(seleccionadosCompras);
    const todosMarcados =
      productoIds.length > 0 && productoIds.every((id) => setActual.has(id));
    if (todosMarcados) {
      const aQuitar = new Set(productoIds);
      setSeleccionadosCompras((prev) => prev.filter((id) => !aQuitar.has(id)));
    } else {
      const combinados = new Set([...seleccionadosCompras, ...productoIds]);
      setSeleccionadosCompras(Array.from(combinados));
    }
  };

  const esFiltroEstadosPorDefecto =
    estadosSeleccionados.length === ESTADOS_FILTRO_POR_DEFECTO.length &&
    ESTADOS_FILTRO_POR_DEFECTO.every((estado) => estadosSeleccionados.includes(estado));

  const hayFiltrosActivos = Boolean(
    busqueda.trim() ||
      filtroSucursalId ||
      filtroUrgencia ||
      (vistaCentral === 'pedidos' && !esFiltroEstadosPorDefecto)
  );

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroSucursalId('');
    setFiltroUrgencia('');
    setEstadosSeleccionados([...ESTADOS_FILTRO_POR_DEFECTO]);
  };

  const puedeRecibirEnPdv = useCallback(
    (sucursalId: string): boolean => {
      if (esCentral) return false;
      if (contextoActivo.contextoSucursalId) {
        return contextoActivo.contextoSucursalId === sucursalId;
      }
      return Boolean(contextoUsuario?.pdvsAsignados.some((p) => p.id === sucursalId));
    },
    [esCentral, contextoActivo.contextoSucursalId, contextoUsuario]
  );

  const abrirNuevoPedido = () => {
    setPedidoEditando(null);
    setPedidoModalAbierto(true);
  };

  const abrirEditarPedido = async (pedido: PedidoReposicion) => {
    if (pedido.items && pedido.items.length > 0) {
      setPedidoEditando(pedido);
      setPedidoModalAbierto(true);
      return;
    }
    try {
      const detalle = await pedidoReposicionClient.obtenerPorId(pedido.id, contextoActivo);
      if (detalle) {
        setPedidoEditando(detalle);
        setPedidoModalAbierto(true);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo cargar el pedido para editar.');
    }
  };

  const handleCrearPedido = async (payload: PedidoReposicionCrearInput) => {
    setProcesandoAccion(true);
    try {
      const creado = await pedidoReposicionClient.crear(payload, contextoActivo);
      showSuccess(`Pedido ${creado.numero} creado correctamente.`);
      setPedidoModalAbierto(false);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al crear el pedido.');
      throw err;
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleActualizarPedido = async (id: string, payload: PedidoReposicionActualizarInput) => {
    setProcesandoAccion(true);
    try {
      const actualizado = await pedidoReposicionClient.actualizar(id, payload, contextoActivo);
      showSuccess(`Pedido ${actualizado.numero} actualizado.`);
      setPedidoModalAbierto(false);
      setPedidoEditando(null);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al actualizar el pedido.');
      throw err;
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleMarcarEnRevision = async (pedido: PedidoReposicion) => {
    setProcesandoAccion(true);
    try {
      await pedidoReposicionClient.marcarEnRevision(pedido.id);
      showSuccess(`Pedido ${pedido.numero} marcado En Revisión (edición bloqueada para el PDV).`);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo marcar En Revisión.');
    } finally {
      setProcesandoAccion(false);
    }
  };

  const abrirModalCantidad = async (modo: ModoCantidadLineas, pedido: PedidoReposicion) => {
    if (pedido.items && pedido.items.length > 0) {
      setModalCantidad({ modo, pedido });
      return;
    }
    try {
      const detalle = await pedidoReposicionClient.obtenerPorId(pedido.id, contextoActivo);
      if (detalle) {
        setModalCantidad({ modo, pedido: detalle });
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudieron cargar las líneas del pedido.');
    }
  };

  const handleConfirmarCantidadLineas = async (pedidoId: string, items: CantidadLineaInput[]) => {
    if (!modalCantidad) return;
    setProcesandoAccion(true);
    try {
      if (modalCantidad.modo === 'enviar') {
        const res = await pedidoReposicionClient.enviarRemito(pedidoId, items);
        const ultimoRemito = res.remitos[0]?.numeroRemito;
        showSuccess(
          ultimoRemito
            ? `Envío registrado con remito ${ultimoRemito}.`
            : `Envío registrado para ${res.numero}.`
        );
      } else if (modalCantidad.modo === 'recibir') {
        const res = await pedidoReposicionClient.confirmarRecepcion(
          pedidoId,
          items,
          contextoActivo
        );
        showSuccess(`Recepción confirmada en ${res.sucursalNombre} (${res.numero}).`);
      } else {
        const res = await pedidoReposicionClient.liberarReservas(pedidoId, items);
        showSuccess(`Reserva liberada en Casa Central (${res.numero}).`);
      }
      setModalCantidad(null);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo completar la operación.');
      throw err;
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleAbrirProductoEnCompras = (productoId: string) => {
    if (!esCentral) return;
    setBusqueda('');
    setFiltroSucursalId('');
    setFiltroUrgencia('');
    setVistaCentral('compras');
    setSeleccionadosCompras([productoId]);
  };

  const handleConfirmarTrasladoLote = async (payload: LoteTrasladoRequest) => {
    setProcesandoAccion(true);
    try {
      const res = await pedidoReposicionClient.asignarTrasladoLote(payload);
      showSuccess(
        `Stock reservado para traslado: ${res.unidadesAsignadas} u. en ${res.pedidosActualizados} pedido(s).`
      );
      setModalLoteModo(null);
      setSeleccionadosCompras([]);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al reservar stock para traslado.');
      throw err;
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleConfirmarCompraLote = async (payload: LoteCompraRequest) => {
    setProcesandoAccion(true);
    try {
      const res = await pedidoReposicionClient.comprarYAsignarLote(payload);
      setUltimaCompraCreada(res);
      showSuccess(
        `Compra ${res.compraNumero} registrada (${res.unidadesCompradas} u., ${res.unidadesAsignadas} u. asignadas a pedidos).`
      );
      setModalLoteModo(null);
      setSeleccionadosCompras([]);
      await recargarDatos();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al registrar la orden de compra.');
      throw err;
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleVerDetallePedido = (pedidoId: string) => {
    guardarContextoReposicionSesion(contextoActivo);
    const params = new URLSearchParams();
    params.set('modo', contextoActivo.modo);
    if (contextoActivo.contextoSucursalId) {
      params.set('contextoSucursalId', contextoActivo.contextoSucursalId);
    }
    router.push(`/pedidos-reposicion/${pedidoId}?${params.toString()}`);
  };

  if (!contextoListo && cargandoDatos) {
    return <div className={styles.loadingState}>Cargando módulo de pedidos de reposición...</div>;
  }

  if (!contextoUsuario && errorCarga) {
    return (
      <div className={styles.errorState} role="alert">
        <span>{errorCarga}</span>
        <Button variant="secondary" onClick={() => void cargarContextoInicial()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const esMultiContexto = Boolean(
    contextoUsuario &&
      ((contextoUsuario.tieneAccesoCentral && contextoUsuario.pdvsAsignados.length > 0) ||
        (!contextoUsuario.tieneAccesoCentral && contextoUsuario.pdvsAsignados.length > 1))
  );

  const valorSelectorContexto =
    contextoActivo.modo === 'central'
      ? 'central'
      : `pdv:${contextoActivo.contextoSucursalId ?? ''}`;

  const nombrePdvActivo =
    contextoUsuario?.pdvsAsignados.find((p) => p.id === contextoActivo.contextoSucursalId)
      ?.nombre ?? 'Punto de Venta';

  const sucursalesParaNuevoPedido = esCentral
    ? contextoUsuario?.sucursalesDisponibles ?? []
    : contextoUsuario?.pdvsAsignados ?? [];

  const vistaActiva = esCentral ? vistaCentral : 'pedidos';

  return (
    <div className={styles.workspace}>
      {/* Cabecera y selector de contexto operativo */}
      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>
              {esCentral ? 'Pedidos de Reposición' : 'Mis Pedidos de Reposición'}
            </h1>
            {!esMultiContexto && (
              <span
                className={
                  esCentral ? styles.contextBadgeCentral : styles.contextBadgePdv
                }
              >
                {esCentral ? (
                  <>
                    <Building2 size={14} aria-hidden="true" />
                    {contextoUsuario?.centralSucursal?.nombre ?? 'Sucursal Central'}
                  </>
                ) : (
                  <>
                    <Store size={14} aria-hidden="true" />
                    {nombrePdvActivo}
                  </>
                )}
              </span>
            )}
          </div>
          <p className={styles.subtitle}>
            {esCentral
              ? 'Gestión centralizada de demanda agregada, compras, reservas de stock y envíos por remito.'
              : `Solicitudes de reposición y confirmación de recepciones para ${nombrePdvActivo}.`}
          </p>
        </div>

        <div className={styles.topActions}>
          {esMultiContexto && contextoUsuario && (
            <label className={styles.contextSwitch}>
              <span className={styles.contextLabel}>
                {esCentral ? (
                  <Building2 size={14} aria-hidden="true" />
                ) : (
                  <Store size={14} aria-hidden="true" />
                )}
                Operando como:
              </span>
              <select
                aria-label="Contexto operativo"
                value={valorSelectorContexto}
                onChange={(e) => cambiarContextoOperativo(e.target.value)}
                className={styles.contextSelect}
              >
                {contextoUsuario.tieneAccesoCentral && (
                  <option value="central">
                    {contextoUsuario.centralSucursal?.nombre ?? 'Casa Central'} (Compras)
                  </option>
                )}
                {contextoUsuario.pdvsAsignados.map((pdv) => (
                  <option key={pdv.id} value={`pdv:${pdv.id}`}>
                    {pdv.nombre} (Punto de Venta)
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => void recargarDatos()}
            className={styles.ghostBtn}
            disabled={cargandoDatos}
            title="Actualizar listado"
          >
            <RefreshCw size={15} aria-hidden="true" />
            Actualizar
          </button>

          {sucursalesParaNuevoPedido.length > 0 && (
            <Button variant="primary" onClick={abrirNuevoPedido}>
              <Plus size={16} aria-hidden="true" />
              Nuevo pedido
            </Button>
          )}
        </div>
      </div>

      {/* Sub-tabs exclusivas de Sucursal Central */}
      {esCentral && (
        <div className={styles.subTabsBar}>
          <div className={styles.subTabs} role="tablist" aria-label="Vistas de Sucursal Central">
            <button
              type="button"
              role="tab"
              aria-selected={vistaActiva === 'pedidos'}
              onClick={() => setVistaCentral('pedidos')}
              className={`${styles.subTab} ${vistaActiva === 'pedidos' ? styles.subTabActive : ''}`}
            >
              <ClipboardList size={16} aria-hidden="true" />
              <span>Pedidos</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={vistaActiva === 'compras'}
              onClick={() => setVistaCentral('compras')}
              className={`${styles.subTab} ${vistaActiva === 'compras' ? styles.subTabActive : ''}`}
            >
              <ShoppingCart size={16} aria-hidden="true" />
              <span>Compras</span>
            </button>
          </div>
        </div>
      )}

      {/* Banner informativo tras generar una Operación de Compra desde Compras */}
      {esCentral && ultimaCompraCreada && (
        <div className={styles.compraBanner} role="status">
          <span>
            Orden de compra <strong>{ultimaCompraCreada.compraNumero}</strong> registrada (
            {ultimaCompraCreada.unidadesCompradas} u. compradas ·{' '}
            {ultimaCompraCreada.unidadesAsignadas} u. asignadas a pedidos). Al recibir la mercadería
            del proveedor en Casa Central, el stock quedará automáticamente reservado y listo para
            enviar.
          </span>
          <div className={styles.compraBannerActions}>
            {ultimaCompraCreada.compraOperacionId && (
              <Button
                variant="secondary"
                onClick={() =>
                  router.push(`/operaciones/${ultimaCompraCreada.compraOperacionId}`)
                }
              >
                <ExternalLink size={14} aria-hidden="true" />
                Ver compra en Operaciones
              </Button>
            )}
            <button
              type="button"
              className={styles.clearFiltersBtn}
              onClick={() => setUltimaCompraCreada(null)}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Barra de filtros, orden y controles */}
      <div className={styles.toolbar}>
        <div className={styles.filtersGroup}>
          <div className={styles.searchBox}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={
                vistaActiva === 'compras'
                  ? 'Buscar producto, código o pedido #PR...'
                  : 'Buscar por pedido #PR, producto o código...'
              }
              aria-label="Buscar en reposición"
              className={styles.searchInput}
            />
          </div>

          {vistaActiva === 'pedidos' && (
            <FiltroEstadosDropdown
              seleccionados={estadosSeleccionados}
              onChange={setEstadosSeleccionados}
            />
          )}

          {esCentral && (contextoUsuario?.sucursalesDisponibles.length ?? 0) > 0 && (
            <select
              aria-label="Filtrar por sucursal"
              value={filtroSucursalId}
              onChange={(e) => setFiltroSucursalId(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="">Todas las sucursales</option>
              {contextoUsuario?.sucursalesDisponibles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filtrar por urgencia"
            value={filtroUrgencia}
            onChange={(e) => setFiltroUrgencia(e.target.value as NivelUrgencia | '')}
            className={styles.filterSelect}
          >
            <option value="">Todas las urgencias</option>
            {(['critica', 'alta', 'media', 'baja'] as NivelUrgencia[]).map((u) => (
              <option key={u} value={u}>
                Urgencia: {ETIQUETA_URGENCIA[u]}
              </option>
            ))}
          </select>

          {hayFiltrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className={styles.clearFiltersBtn}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div className={styles.controlsGroup}>
          <div className={styles.segmented} role="group" aria-label="Criterio de ordenamiento">
            <button
              type="button"
              onClick={() => setOrden('fecha')}
              className={`${styles.segmentBtn} ${orden === 'fecha' ? styles.segmentBtnActive : ''}`}
              title="Ordenar del pedido más antiguo al más reciente"
            >
              <ArrowUpDown size={13} aria-hidden="true" />
              Más antiguo arriba
            </button>
            <button
              type="button"
              onClick={() => setOrden('prioridad')}
              className={`${styles.segmentBtn} ${
                orden === 'prioridad' ? styles.segmentBtnActive : ''
              }`}
              title="Ordenar por mayor urgencia y luego antigüedad"
            >
              Mayor urgencia arriba
            </button>
          </div>

          {vistaActiva === 'pedidos' && (
            <>
              <div className={styles.segmented} role="group" aria-label="Modo de visualización">
                <button
                  type="button"
                  onClick={() => setVistaPedidos('lista')}
                  className={`${styles.segmentBtn} ${
                    vistaPedidos === 'lista' ? styles.segmentBtnActive : ''
                  }`}
                >
                  <List size={14} aria-hidden="true" />
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => setVistaPedidos('board')}
                  className={`${styles.segmentBtn} ${
                    vistaPedidos === 'board' ? styles.segmentBtnActive : ''
                  }`}
                >
                  <Kanban size={14} aria-hidden="true" />
                  Board
                </button>
              </div>

              {vistaPedidos === 'lista' && pedidosVisibles.length > 0 && (
                <button
                  type="button"
                  onClick={toggleColapsarTodos}
                  className={styles.ghostBtn}
                >
                  {todosColapsados ? (
                    <>
                      <ChevronsUpDown size={14} aria-hidden="true" />
                      Desplegar todos
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp size={14} aria-hidden="true" />
                      Colapsar todos
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Barra de acciones por lote en pestaña Compras */}
      {esCentral && vistaActiva === 'compras' && comprasVisibles.length > 0 && (
        <div className={styles.batchBar}>
          <div className={styles.batchInfo}>
            <span className={styles.batchCount}>
              {demandasSeleccionadas.length} producto(s) seleccionado(s)
            </span>
            {demandasSeleccionadas.length > 0 && (
              <span>
                · {demandasSeleccionadasConStock.length} con stock disponible en Casa Central
              </span>
            )}
          </div>
          <div className={styles.batchActions}>
            <Button
              variant="secondary"
              disabled={demandasSeleccionadasConStock.length === 0}
              onClick={() => setModalLoteModo('traslado')}
            >
              <Truck size={15} aria-hidden="true" />
              Trasladar ({demandasSeleccionadasConStock.length})
            </Button>
            <Button
              variant="primary"
              disabled={demandasSeleccionadas.length === 0}
              onClick={() => setModalLoteModo('compra')}
            >
              <ShoppingCart size={15} aria-hidden="true" />
              Comprar ({demandasSeleccionadas.length})
            </Button>
          </div>
        </div>
      )}

      {/* Contenido principal */}
      {errorCarga ? (
        <div className={styles.errorState} role="alert">
          <span>{errorCarga}</span>
          <Button variant="secondary" onClick={() => void recargarDatos()}>
            Reintentar
          </Button>
        </div>
      ) : cargandoDatos ? (
        <div className={styles.loadingState}>Actualizando información...</div>
      ) : vistaActiva === 'compras' && esCentral ? (
        <ComprasAgregadasTabla
          items={comprasVisibles}
          seleccionadosIds={seleccionadosCompras}
          onToggleProducto={toggleProductoCompras}
          onToggleTodos={toggleTodosCompras}
          onVerPedidos={() => setVistaCentral('pedidos')}
        />
      ) : vistaPedidos === 'board' ? (
        <PedidosBoard
          pedidos={pedidosVisibles}
          esCentral={esCentral}
          puedeRecibirEnPdv={puedeRecibirEnPdv}
          estadosSeleccionados={estadosSeleccionados}
          onVerDetalle={handleVerDetallePedido}
          onEditarPedido={!esCentral ? abrirEditarPedido : undefined}
          onAbrirProductoEnCompras={esCentral ? handleAbrirProductoEnCompras : undefined}
          onLiberarReserva={
            esCentral ? (pedido) => void abrirModalCantidad('liberar', pedido) : undefined
          }
          onEnviarRemito={
            esCentral ? (pedido) => void abrirModalCantidad('enviar', pedido) : undefined
          }
          onConfirmarRecepcion={
            !esCentral ? (pedido) => void abrirModalCantidad('recibir', pedido) : undefined
          }
        />
      ) : (
        <PedidosLista
          pedidos={pedidosVisibles}
          esCentral={esCentral}
          puedeRecibirEnPdv={puedeRecibirEnPdv}
          colapsados={colapsados}
          onToggleColapso={toggleColapsoPedido}
          onVerDetalle={handleVerDetallePedido}
          onNuevoPedido={abrirNuevoPedido}
          onEditarPedido={!esCentral ? abrirEditarPedido : undefined}
          onMarcarEnRevision={esCentral ? handleMarcarEnRevision : undefined}
          onAbrirProductoEnCompras={esCentral ? handleAbrirProductoEnCompras : undefined}
          onLiberarReserva={
            esCentral ? (pedido) => void abrirModalCantidad('liberar', pedido) : undefined
          }
          onEnviarRemito={
            esCentral ? (pedido) => void abrirModalCantidad('enviar', pedido) : undefined
          }
          onConfirmarRecepcion={
            !esCentral ? (pedido) => void abrirModalCantidad('recibir', pedido) : undefined
          }
        />
      )}

      {/* Modal de creación / edición de pedido */}
      <PedidoModal
        abierto={pedidoModalAbierto}
        pedidoEditar={pedidoEditando}
        sucursalesPdv={sucursalesParaNuevoPedido}
        sucursalFijaId={!esCentral ? contextoActivo.contextoSucursalId : undefined}
        submitting={procesandoAccion}
        onClose={() => {
          setPedidoModalAbierto(false);
          setPedidoEditando(null);
        }}
        onCrear={handleCrearPedido}
        onActualizar={handleActualizarPedido}
      />

      {/* Modal de envío / recepción / liberación de reserva */}
      <CantidadLineasModal
        abierto={Boolean(modalCantidad)}
        modo={modalCantidad?.modo ?? 'enviar'}
        pedido={modalCantidad?.pedido ?? null}
        submitting={procesandoAccion}
        onClose={() => setModalCantidad(null)}
        onConfirmar={handleConfirmarCantidadLineas}
      />

      {/* Modal atómico por lote: Trasladar o Comprar */}
      <AsignacionLoteModal
        abierto={Boolean(modalLoteModo)}
        modo={modalLoteModo ?? 'traslado'}
        demandas={
          modalLoteModo === 'traslado' ? demandasSeleccionadasConStock : demandasSeleccionadas
        }
        submitting={procesandoAccion}
        onClose={() => setModalLoteModo(null)}
        onQuitarProducto={(productoId) => {
          const restantes = seleccionadosCompras.filter((id) => id !== productoId);
          setSeleccionadosCompras(restantes);
          const quedanElegibles =
            modalLoteModo === 'traslado'
              ? compras.some(
                  (c) => restantes.includes(c.productoId) && c.stockCentralDisponible > 0
                )
              : restantes.length > 0;
          if (!quedanElegibles) {
            setModalLoteModo(null);
          }
        }}
        onConfirmarTraslado={handleConfirmarTrasladoLote}
        onConfirmarCompra={handleConfirmarCompraLote}
      />
    </div>
  );
}
