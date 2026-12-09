import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PedidosReposicionWorkspace from './PedidosReposicionWorkspace';
import { pedidoReposicionClient } from '../../../../../lib/api/pedido-reposicion.client';
import type {
  DemandaProductoCompras,
  PedidoReposicion,
} from '../../../../../lib/types/PedidoReposicion';

const { toast, push } = vi.hoisted(() => ({
  toast: { showError: vi.fn(), showSuccess: vi.fn() },
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

vi.mock('../../../../../context/ToastContext', () => ({
  useToast: () => toast,
}));

vi.mock('../../../../../lib/api/proveedor.client', () => ({
  proveedorClient: {
    obtenerTodos: vi.fn(async () => [{ id: 'prov-1', nombre: 'Proveedor Seguridad SA', activo: true }]),
  },
}));

vi.mock('../../../../../lib/api/stock.client', () => ({
  stockClient: {
    obtenerTodos: vi.fn(async () => []),
  },
}));

vi.mock('../../../../../lib/api/pedido-reposicion.client', () => ({
  pedidoReposicionClient: {
    obtenerContexto: vi.fn(),
    obtenerTodos: vi.fn(),
    obtenerComprasAgregadas: vi.fn(),
    obtenerPorId: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    marcarEnRevision: vi.fn(),
    asignarTrasladoLote: vi.fn(),
    comprarYAsignarLote: vi.fn(),
    liberarReservas: vi.fn(),
    enviarRemito: vi.fn(),
    confirmarRecepcion: vi.fn(),
  },
}));

function buildPedidoPdv(): PedidoReposicion {
  return {
    id: 'ped-1',
    numero: 'PR-0010',
    tenantId: 't-1',
    sucursalId: 'pdv-1',
    productoSucursalId: 'ps-1',
    usuarioId: 'u-1',
    cantidad: 5,
    urgencia: 'alta',
    enRevision: false,
    estado: 'sin_stock',
    estadosCoincidentes: ['sin_stock'],
    desgloseEstados: { sinStock: 3, sinEnviar: 0, enviado: 2, recibido: 0 },
    editablePorPdv: true,
    resumenCantidades: {
      solicitado: 5,
      asignado: 2,
      enviado: 2,
      recibido: 0,
      sinStock: 3,
      listoParaEnviar: 0,
      enTransito: 2,
    },
    fecha: '2026-12-02T10:00:00Z',
    productoNombre: 'Sensor Infrarrojo PIR',
    productoCodigo: 'PIR-200',
    sucursalNombre: 'PDV Norte',
    usuarioNombre: 'María',
    items: [
      {
        id: 'lin-1',
        productoSucursalId: 'ps-1',
        productoId: 'prod-1',
        productoCodigo: 'PIR-200',
        productoNombre: 'Sensor Infrarrojo PIR',
        cantidad: 5,
        cantidadAsignada: 2,
        cantidadEnviada: 2,
        cantidadRecibida: 0,
        desgloseEstados: { sinStock: 3, sinEnviar: 0, enviado: 2, recibido: 0 },
      },
    ],
  };
}

function buildDemandaCompras(): DemandaProductoCompras {
  return {
    productoId: 'prod-1',
    productoCodigo: 'PIR-200',
    productoNombre: 'Sensor Infrarrojo PIR',
    costoReposicionArs: 18000,
    costoReposicionUsd: null,
    monedaCosto: 'ARS',
    stockCentralDisponible: 4,
    stockCentralReservado: 0,
    totalSolicitado: 5,
    faltante: 1,
    cantidadPedidos: 1,
    fechaMasAntigua: '2026-12-02T10:00:00Z',
    urgenciaMaxima: 'alta',
    lineas: [
      {
        lineaId: 'lin-1',
        pedidoId: 'ped-1',
        pedidoNumero: 'PR-0010',
        sucursalId: 'pdv-1',
        sucursalNombre: 'PDV Norte',
        fecha: '2026-12-02T10:00:00Z',
        urgencia: 'alta',
        cantidadSolicitada: 5,
        cantidadYaCubierta: 0,
        cantidadPendiente: 5,
      },
    ],
  };
}

describe('PedidosReposicionWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('en modo PDV oculta la pestaña Compras y estados privados, y permite editar y confirmar recepción', async () => {
    vi.mocked(pedidoReposicionClient.obtenerContexto).mockResolvedValue({
      tieneAccesoCentral: false,
      centralSucursal: { id: 'central-1', nombre: 'Casa Central' },
      pdvsAsignados: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    });
    vi.mocked(pedidoReposicionClient.obtenerTodos).mockResolvedValue([buildPedidoPdv()]);

    render(<PedidosReposicionWorkspace />);

    expect(await screen.findByText('Mis Pedidos de Reposición')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Compras/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Compras \(interno\)/i)).not.toBeInTheDocument();

    // Tiene unidades en camino: queda en "Para recibir" y la acción principal es recibirlas.
    expect(await screen.findByRole('button', { name: /Para recibir/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recibir 2 u.' })).toBeInTheDocument();

    // Editar sigue disponible, pero como acción secundaria del menú ⋮.
    fireEvent.click(screen.getByRole('button', { name: 'Acciones de PR-0010' }));
    expect(screen.getByRole('menuitem', { name: 'Editar' })).toBeInTheDocument();

    expect(pedidoReposicionClient.obtenerComprasAgregadas).not.toHaveBeenCalled();
  });

  it('en Sucursal Central muestra sub-tabs Pedidos y Compras con botones separados Trasladar y Comprar', async () => {
    vi.mocked(pedidoReposicionClient.obtenerContexto).mockResolvedValue({
      tieneAccesoCentral: true,
      centralSucursal: { id: 'central-1', nombre: 'Casa Central' },
      pdvsAsignados: [],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    });
    vi.mocked(pedidoReposicionClient.obtenerTodos).mockResolvedValue([buildPedidoPdv()]);
    vi.mocked(pedidoReposicionClient.obtenerComprasAgregadas).mockResolvedValue([
      buildDemandaCompras(),
    ]);

    render(<PedidosReposicionWorkspace />);

    const tabCompras = await screen.findByRole('tab', { name: /Compras/i });
    expect(screen.getByRole('tab', { name: /Pedidos/i })).toBeInTheDocument();

    fireEvent.click(tabCompras);

    expect(await screen.findByText('Sensor Infrarrojo PIR')).toBeInTheDocument();

    // Seleccionar el producto habilita Trasladar y Comprar por separado
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);

    const btnTrasladar = screen.getByRole('button', { name: /Trasladar \(1\)/i });
    const btnComprar = screen.getByRole('button', { name: /Comprar \(1\)/i });
    expect(btnTrasladar).not.toBeDisabled();
    expect(btnComprar).not.toBeDisabled();
  });

  it('usuario multi-sucursal (Central + PDV) puede alternar contexto operativo y ocultar Compras al pasar a PDV', async () => {
    vi.mocked(pedidoReposicionClient.obtenerContexto).mockResolvedValue({
      tieneAccesoCentral: true,
      centralSucursal: { id: 'central-1', nombre: 'Casa Central' },
      pdvsAsignados: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    });
    vi.mocked(pedidoReposicionClient.obtenerTodos).mockResolvedValue([buildPedidoPdv()]);
    vi.mocked(pedidoReposicionClient.obtenerComprasAgregadas).mockResolvedValue([
      buildDemandaCompras(),
    ]);

    render(<PedidosReposicionWorkspace />);

    const selector = await screen.findByLabelText('Contexto operativo');
    expect(screen.getByRole('tab', { name: /Compras/i })).toBeInTheDocument();

    fireEvent.change(selector, { target: { value: 'pdv:pdv-1' } });

    await waitFor(() => {
      expect(screen.queryByRole('tab', { name: /Compras/i })).not.toBeInTheDocument();
    });
    expect(pedidoReposicionClient.obtenerTodos).toHaveBeenLastCalledWith(
      expect.objectContaining({
        contexto: { modo: 'pdv', contextoSucursalId: 'pdv-1' },
      })
    );
  });

  it('agrupa los pedidos recibidos en una sección plegada que se puede desplegar', async () => {
    const pedidoPendiente = buildPedidoPdv();
    const pedidoRecibido: PedidoReposicion = {
      ...buildPedidoPdv(),
      id: 'ped-recibido',
      numero: 'PR-0011',
      estado: 'recibido',
      estadosCoincidentes: ['recibido'],
      desgloseEstados: { sinStock: 0, sinEnviar: 0, enviado: 0, recibido: 5 },
      editablePorPdv: false,
      resumenCantidades: {
        solicitado: 5,
        asignado: 5,
        enviado: 5,
        recibido: 5,
        sinStock: 0,
        listoParaEnviar: 0,
        enTransito: 0,
      },
    };

    vi.mocked(pedidoReposicionClient.obtenerContexto).mockResolvedValue({
      tieneAccesoCentral: false,
      centralSucursal: { id: 'central-1', nombre: 'Casa Central' },
      pdvsAsignados: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
      sucursalesDisponibles: [{ id: 'pdv-1', nombre: 'PDV Norte' }],
    });
    vi.mocked(pedidoReposicionClient.obtenerTodos).mockResolvedValue([
      pedidoPendiente,
      pedidoRecibido,
    ]);

    render(<PedidosReposicionWorkspace />);

    expect(await screen.findByText('PR-0010')).toBeInTheDocument();
    expect(screen.queryByText('PR-0011')).not.toBeInTheDocument();
    // En la lista no hay filtro de estados: las secciones ya ordenan por etapa.
    expect(screen.queryByRole('button', { name: /Estados/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Limpiar filtros/i })).not.toBeInTheDocument();

    const seccionRecibidos = screen.getByRole('button', { name: /Recibidos/i });
    expect(seccionRecibidos).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(seccionRecibidos);
    expect(seccionRecibidos).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('PR-0011')).toBeInTheDocument();

    fireEvent.click(seccionRecibidos);
    expect(screen.queryByText('PR-0011')).not.toBeInTheDocument();
    expect(screen.getByText('PR-0010')).toBeInTheDocument();
  });
});
