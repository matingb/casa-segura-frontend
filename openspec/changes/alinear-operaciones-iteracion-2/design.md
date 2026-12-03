# Experiencia de Operaciones en Iteración 2

## Context

El menú principal enlaza Operaciones, Pedidos de reposición y Cuentas financieras. Operaciones admite alta de compra, venta, traslado y movimiento, además de listado y detalle. La [matriz compartida del backend](../../../../casa-segura-backend/openspec/changes/alinear-operaciones-iteracion-2/design.md) documenta fuentes, brechas y definiciones pendientes.

## Goals / Non-Goals

Dar continuidad al flujo entre alta, acciones posteriores, consulta de documentos y origen desde reposición. Los estados y los permisos de cada acción dependen del backend. El alcance funcional está en la [propuesta](proposal.md).

## Decisions

Propuesta técnica para revisión.

| Entrada actual | Cambio previsto |
| --- | --- |
| [Modal de nueva operación](../../../src/app/(modulos)/operaciones/_components/NuevaOperacionModal/NuevaOperacionModal.tsx) y formularios de [compra](../../../src/app/(modulos)/operaciones/_components/OperacionForm/CompraForm.tsx) y [venta](../../../src/app/(modulos)/operaciones/_components/OperacionForm/VentaForm.tsx) | Reutilizar los formularios al guardar, retomar y convertir presupuestos, o editar una operación elegible. Mantener la recepción por destino en compra. En venta, distinguir guardar pendiente de confirmar una entrega y preservar los datos ante conflicto de stock. |
| [Listado](../../../src/app/(modulos)/operaciones/_components/OperacionesCatalogo/OperacionesCatalogo.tsx) y [detalle](../../../src/app/(modulos)/operaciones/_components/OperacionDetalle/OperacionDetalle.tsx) | Mostrar y buscar el número visible. Permitir impresión del detalle. Mostrar movimientos discretos y su número y PDF, preservando los estados de stock y dinero. Actualizar la elegibilidad de edición y baja tras registrar un movimiento. |
| [Formulario de traslado](../../../src/app/(modulos)/operaciones/_components/OperacionForm/TrasladoForm.tsx) y detalle | Presentar alta, despacho y recepción en sus etapas. Mostrar destinos habilitados por el contrato de traslado y actualizar el detalle después de cada confirmación. Representar el flete según la definición pendiente. |
| [Detalle de reposición](../../../src/app/(modulos)/pedidos-reposicion/_components/PedidoReposicionDetalle/PedidoReposicionDetalle.tsx) | Conservar el acceso a compra y agregar la acción de traslado cuando corresponda, con el pedido como contexto y su destino precargado. |
| [Formulario de movimiento](../../../src/app/(modulos)/operaciones/_components/OperacionForm/MovimientoForm.tsx), [cuentas](../../../src/app/(modulos)/cuentas-financieras) y [cliente de operaciones](../../../src/lib/api/operaciones.client.ts) | Incorporar el flujo de ajuste y la desactivación de cuentas, adaptar selectores y mostrar el error de saldo insuficiente. Consultar historial existente aunque una cuenta esté desactivada. |

Reutilizar el cliente HTTP, los componentes base y CSS Modules. Evaluar el generador PDF que usa [Lista de precios](../../../src/app/(modulos)/lista-precios/_lib/exportPdf.ts) si el documento se genera en el navegador. La autorización debe llegar con los datos del movimiento.

## Risks / Trade-offs

- Al abrir por URL directa o al confirmar después de un cambio de acceso, el backend puede devolver un error. Limpiar el detalle protegido y presentar el estado correspondiente.
- Una operación previa puede tener un resumen de stock y carecer del detalle por movimiento. Mostrar el resumen disponible y ofrecer PDFs de los movimientos documentables.
- El nombre o costo del catálogo puede cambiar después de registrar un movimiento. Usar el número y los datos históricos provistos para el documento.


## Contrato implementado

- La opción Presupuestos del filtro Estado permite retomar los registros y seguir el vínculo con la operación consolidada. Los formularios reutilizan las líneas existentes al editar o convertir y conservan los datos ante conflictos de stock, saldo o revisión.
- El detalle usa las acciones autorizadas por el backend. Una venta pendiente muestra por separado las unidades entregadas y el estado de cobro. Los traslados exponen despacho y recepción según la sucursal del usuario. Las diferencias pueden referenciar el traslado.
- La descarga solicita los datos autorizados nuevamente y genera el PDF de ese movimiento. Los registros históricos con detalle insuficiente se muestran en su historial de stock o cuentas. La impresión usa el detalle de la operación.
- Los selectores de pago y cobro excluyen cuentas desactivadas. El detalle de cuenta conserva sus movimientos y permite cambiar su estado.
