# Operaciones de Casa Segura en Iteración 2

## Why

El módulo tiene alta, listado y detalle para compras, ventas, traslados y movimientos financieros. Iteración 2 agrega presupuestos, acciones separadas por etapa y documentos asociados a cada movimiento.

## What Changes

- Incorporar alta, edición, baja y conversión de presupuestos de compra y venta. Mostrar edición y baja de operaciones según su elegibilidad.
- Mostrar los impactos de stock y dinero con su propio historial, número y PDF. Permitir identificar, buscar e imprimir la operación.
- En ventas, diferenciar el registro comercial de la entrega efectiva y resolver los conflictos de stock desde el formulario.
- Mostrar las acciones de despacho y recepción por sucursal, el estado de tránsito y el acceso a crear un traslado desde reposición.
- Incorporar ajustes con motivo libre y mostrar errores de saldo insuficiente en los flujos que generan débitos.

## Capabilities

### New Capabilities

- `ciclo-operaciones` comprende formularios, listado, detalle y documentos.
- `traslados-de-stock` comprende el flujo por sucursal y el origen desde reposición.
- `ajustes-y-saldos` comprende el formulario de ajuste y los mensajes de saldo.

### Modified Capabilities

El change de [compras centralizadas](../compras-centralizadas-y-bloqueo-operaciones/specs/compras-centralizadas/spec.md) aporta el flujo de recepción por destino.

## Impact

Pantallas de Operaciones, acceso desde Pedidos de reposición y selector e historial de Cuentas financieras. Dashboard, circuito administrativo general de reposición y gestión de roles quedan fuera de esta propuesta.

La [matriz actual y objetivo del backend](../../../../casa-segura-backend/openspec/changes/alinear-operaciones-iteracion-2/design.md) es la referencia compartida. El [diseño de frontend](design.md) detalla los puntos de entrada.
