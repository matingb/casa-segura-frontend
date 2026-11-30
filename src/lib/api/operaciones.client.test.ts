import { describe, expect, it } from 'vitest';
import { mapApiOperacionDetalleToOperacionDetalle, mapOperacionCrearInputToApiBody } from './operaciones.client';

describe('operacionesClient CAS-48 mapping', () => {
  it('envía los productos de una compra sin asignar stock de sucursal', () => {
    const body = mapOperacionCrearInputToApiBody({
      tipo: 'compra',
      registrarFinanzasAhora: true,
      modoReparto: 'monto',
      items: [{ productoSucursalId: '', productoId: 'producto-1', cantidad: 3 }],
      cuentas: [{ cuentaFinancieraId: 'cuenta-1', montoArs: 100 }],
      compra: { proveedorId: 'proveedor-1', totalArs: 100 },
    });

    expect(body).toMatchObject({
      registrar_finanzas_ahora: true,
      items: [{
        producto_id: 'producto-1',
        cantidad: 3,
      }],
    });
    expect(body).not.toHaveProperty('sucursal_id');
    expect((body.items as object[])[0]).not.toHaveProperty('cantidad_impactada_stock');
  });

  it('envía las recepciones por sucursal junto con la compra', () => {
    const body = mapOperacionCrearInputToApiBody({
      tipo: 'compra',
      items: [{ productoSucursalId: '', productoId: 'producto-1', cantidad: 5 }],
      cuentas: [],
      registrarFinanzasAhora: false,
      compra: { proveedorId: 'prov-1' },
      recepciones: [
        { sucursalId: 'suc-1', items: [{ indiceItem: 0, cantidad: 3 }] },
        { sucursalId: 'suc-2', items: [{ indiceItem: 0, cantidad: 2 }] },
      ],
    });

    expect(body).not.toHaveProperty('sucursal_id');
    expect(body.recepciones).toMatchObject([
      { sucursal_id: 'suc-1', items: [{ indice_item: 0, cantidad: 3 }] },
      { sucursal_id: 'suc-2', items: [{ indice_item: 0, cantidad: 2 }] },
    ]);
  });

  it('deriva el progreso de stock por línea y conserva el estado físico', () => {
    const operacion = mapApiOperacionDetalleToOperacionDetalle({
      id: 'op-1',
      tipo_nombre: 'Venta',
      estado_stock: 'PARCIAL',
      items: [{
        id: 'detalle-1',
        cantidad: 10,
        cantidad_impactada_stock: 4,
        ultima_modificacion_stock_at: '2026-09-15T20:00:00.000Z',
        producto_nombre: 'Cámara',
      }],
      cuentas: [],
    });

    expect(operacion.estadoStock).toBe('PARCIAL');
    expect(operacion.items[0]).toMatchObject({
      cantidad: 10,
      cantidadImpactadaStock: 4,
      cantidadPendienteStock: 6,
      ultimaModificacionStock: '2026-09-15T20:00:00.000Z',
    });
  });
});
