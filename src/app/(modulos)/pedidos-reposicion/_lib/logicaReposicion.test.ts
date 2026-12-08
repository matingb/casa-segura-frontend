import { describe, expect, it } from 'vitest';
import type {
  ContextoUsuarioReposicion,
  DemandaProductoCompras,
  LineaPendienteComprasRef,
  PedidoReposicion,
} from '../../../../lib/types/PedidoReposicion';
import {
  autoDistribuirPorAntiguedad,
  autoDistribuirPorUrgencia,
  contarPedidosPorEstado,
  filtrarPedidosPorEstados,
  obtenerBucketsActivosPedido,
  ordenarPedidos,
  resolverContextoActivoValido,
  validarAsignacionesLote,
} from './logicaReposicion';

function crearPedidoMock(overrides: Partial<PedidoReposicion>): PedidoReposicion {
  return {
    id: 'ped-1',
    numero: 'PR-0001',
    tenantId: 't-1',
    sucursalId: 'pdv-1',
    productoSucursalId: 'ps-1',
    usuarioId: 'u-1',
    cantidad: 10,
    urgencia: 'media',
    enRevision: false,
    estado: 'sin_stock',
    estadosCoincidentes: ['sin_stock'],
    desgloseEstados: { sinStock: 10, sinEnviar: 0, enviado: 0, recibido: 0 },
    editablePorPdv: true,
    resumenCantidades: {
      solicitado: 10,
      asignado: 0,
      enviado: 0,
      recibido: 0,
      sinStock: 10,
      listoParaEnviar: 0,
      enTransito: 0,
    },
    fecha: '2026-12-01T10:00:00Z',
    productoNombre: 'Cámara Domo IP',
    productoCodigo: 'CAM-001',
    sucursalNombre: 'PDV Norte',
    usuarioNombre: 'Juan',
    ...overrides,
  };
}

describe('logicaReposicion', () => {
  it('calcula buckets duales activos de un pedido con unidades en múltiples etapas', () => {
    const pedido = crearPedidoMock({
      desgloseEstados: { sinStock: 3, sinEnviar: 2, enviado: 4, recibido: 1 },
    });

    expect(obtenerBucketsActivosPedido(pedido)).toEqual([
      { bucket: 'sin_stock', cantidad: 3 },
      { bucket: 'asignado_sin_enviar', cantidad: 2 },
      { bucket: 'enviado', cantidad: 4 },
      { bucket: 'recibido', cantidad: 1 },
    ]);
  });

  it('cuenta y filtra pedidos con estados duales simultáneos', () => {
    const dual = crearPedidoMock({
      id: 'ped-dual',
      numero: 'PR-0001',
      estadosCoincidentes: ['sin_stock', 'enviado', 'parcial', 'en_revision'],
    });
    const recibido = crearPedidoMock({
      id: 'ped-ok',
      numero: 'PR-0002',
      estadosCoincidentes: ['recibido'],
    });

    const conteos = contarPedidosPorEstado([dual, recibido]);
    expect(conteos.all).toBe(2);
    expect(conteos.sin_stock).toBe(1);
    expect(conteos.enviado).toBe(1);
    expect(conteos.parcial).toBe(1);
    expect(conteos.recibido).toBe(1);

    // El pedido dual aparece tanto al filtrar por "sin_stock" como por "enviado"
    expect(filtrarPedidosPorEstados([dual, recibido], ['sin_stock'])).toEqual([dual]);
    expect(filtrarPedidosPorEstados([dual, recibido], ['enviado'])).toEqual([dual]);
    expect(filtrarPedidosPorEstados([dual, recibido], ['recibido'])).toEqual([recibido]);
  });

  it('ordena por antigüedad (fecha asc) o por prioridad (urgencia desc + fecha asc)', () => {
    const antiguoBaja = crearPedidoMock({
      id: '1',
      numero: 'PR-0001',
      urgencia: 'baja',
      fecha: '2026-12-01T08:00:00Z',
    });
    const nuevoCritica = crearPedidoMock({
      id: '2',
      numero: 'PR-0002',
      urgencia: 'critica',
      fecha: '2026-12-03T08:00:00Z',
    });
    const medioCriticaMasAntiguo = crearPedidoMock({
      id: '3',
      numero: 'PR-0003',
      urgencia: 'critica',
      fecha: '2026-12-02T08:00:00Z',
    });

    const porFecha = ordenarPedidos([nuevoCritica, medioCriticaMasAntiguo, antiguoBaja], 'fecha');
    expect(porFecha.map((p) => p.numero)).toEqual(['PR-0001', 'PR-0003', 'PR-0002']);

    const porPrioridad = ordenarPedidos(
      [antiguoBaja, nuevoCritica, medioCriticaMasAntiguo],
      'prioridad'
    );
    expect(porPrioridad.map((p) => p.numero)).toEqual(['PR-0003', 'PR-0002', 'PR-0001']);
  });

  it('auto-distribuye cantidades por antigüedad (FIFO) y por urgencia', () => {
    const lineas: LineaPendienteComprasRef[] = [
      {
        lineaId: 'l-reciente-critica',
        pedidoId: 'p2',
        pedidoNumero: 'PR-0002',
        sucursalId: 's2',
        sucursalNombre: 'PDV Sur',
        fecha: '2026-12-05T10:00:00Z',
        urgencia: 'critica',
        cantidadSolicitada: 6,
        cantidadYaCubierta: 0,
        cantidadPendiente: 6,
      },
      {
        lineaId: 'l-antigua-media',
        pedidoId: 'p1',
        pedidoNumero: 'PR-0001',
        sucursalId: 's1',
        sucursalNombre: 'PDV Norte',
        fecha: '2026-12-01T10:00:00Z',
        urgencia: 'media',
        cantidadSolicitada: 5,
        cantidadYaCubierta: 0,
        cantidadPendiente: 5,
      },
    ];

    expect(autoDistribuirPorAntiguedad(lineas, 8)).toEqual({
      'l-antigua-media': 5,
      'l-reciente-critica': 3,
    });

    expect(autoDistribuirPorUrgencia(lineas, 8)).toEqual({
      'l-reciente-critica': 6,
      'l-antigua-media': 2,
    });
  });

  it('valida asignaciones de lote en modo traslado y modo compra', () => {
    const demanda: DemandaProductoCompras = {
      productoId: 'prod-1',
      productoCodigo: 'ALM-10',
      productoNombre: 'Central de Alarma',
      costoReposicionArs: 50000,
      costoReposicionUsd: null,
      monedaCosto: 'ARS',
      stockCentralDisponible: 4,
      stockCentralReservado: 0,
      totalSolicitado: 6,
      faltante: 2,
      cantidadPedidos: 1,
      fechaMasAntigua: '2026-12-01T10:00:00Z',
      urgenciaMaxima: 'alta',
      lineas: [
        {
          lineaId: 'lin-1',
          pedidoId: 'ped-1',
          pedidoNumero: 'PR-0001',
          sucursalId: 'pdv-1',
          sucursalNombre: 'PDV Norte',
          fecha: '2026-12-01T10:00:00Z',
          urgencia: 'alta',
          cantidadSolicitada: 6,
          cantidadYaCubierta: 0,
          cantidadPendiente: 6,
        },
      ],
    };

    // Traslado que supera el stock disponible falla
    const trasladoExcedido = validarAsignacionesLote(
      'traslado',
      [demanda],
      {},
      { 'lin-1': 5 }
    );
    expect(trasladoExcedido.valido).toBe(false);

    // Traslado dentro del stock disponible pasa
    const trasladoValido = validarAsignacionesLote(
      'traslado',
      [demanda],
      {},
      { 'lin-1': 4 }
    );
    expect(trasladoValido.valido).toBe(true);
    expect(trasladoValido.totalAsignado).toBe(4);

    // Compra sin proveedor falla
    const compraSinProveedor = validarAsignacionesLote(
      'compra',
      [demanda],
      { 'prod-1': 10 },
      { 'lin-1': 6 },
      ''
    );
    expect(compraSinProveedor.valido).toBe(false);

    // Compra con proveedor y excedente para stock de Central pasa
    const compraConExcedente = validarAsignacionesLote(
      'compra',
      [demanda],
      { 'prod-1': 10 },
      { 'lin-1': 6 },
      'prov-1'
    );
    expect(compraConExcedente.valido).toBe(true);
    expect(compraConExcedente.porProducto['prod-1'].remanenteSinAsignar).toBe(4);
  });

  it('resuelve contexto activo válido para usuarios puros y multi-sucursal', () => {
    const soloPdv: ContextoUsuarioReposicion = {
      tieneAccesoCentral: false,
      centralSucursal: { id: 'c1', nombre: 'Casa Central' },
      pdvsAsignados: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    };
    // Si un usuario PDV tiene guardado modo=central en sesión, se fuerza a su PDV
    expect(resolverContextoActivoValido(soloPdv, { modo: 'central' })).toEqual({
      modo: 'pdv',
      contextoSucursalId: 'pdv-1',
    });

    const multiSucursal: ContextoUsuarioReposicion = {
      tieneAccesoCentral: true,
      centralSucursal: { id: 'c1', nombre: 'Casa Central' },
      pdvsAsignados: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    };
    expect(resolverContextoActivoValido(multiSucursal, null)).toEqual({ modo: 'central' });
    expect(
      resolverContextoActivoValido(multiSucursal, {
        modo: 'pdv',
        contextoSucursalId: 'pdv-1',
      })
    ).toEqual({
      modo: 'pdv',
      contextoSucursalId: 'pdv-1',
    });
  });
});
