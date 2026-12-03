# Ciclo de operaciones

## Purpose

Dar acceso a los estados, acciones y documentos necesarios para registrar y seguir compras y ventas desde Operaciones.

## ADDED Requirements

### Requirement: Gestionar presupuestos

La interfaz SHALL permitir guardar una compra o venta como presupuesto, retomarla, editarla, eliminarla y convertirla. SHALL mostrar su número propio y el vínculo con la operación resultante.

#### Scenario: Retomar un presupuesto de venta

- **WHEN** se abre desde el listado un presupuesto guardado
- **THEN** se cargan sus líneas y se habilitan edición, baja y conversión según su estado
- **AND** al convertirlo se abre el detalle de la venta consolidada

### Requirement: Gestionar operaciones antes del primer movimiento

La interfaz SHALL ofrecer edición y baja según los permisos y la elegibilidad informados por el backend. Un impacto de stock o de dinero SHALL actualizar las acciones disponibles.

#### Scenario: Un tercero registra un pago durante la edición

- **WHEN** el guardado se rechaza porque la operación ya tiene impacto
- **THEN** se informa la causa y se permite volver al detalle actualizado

### Requirement: Informar entrega y stock en ventas

La interfaz SHALL distinguir la cantidad vendida de la entregada y ofrecer guardar una venta sin entregar. SHALL mostrar el precio y el descuento aplicables al cliente o a consumidor final y presentar los conflictos de stock del backend al intentar una entrega.

#### Scenario: Registrar diez unidades y entregar cuatro

- **WHEN** se vende con cuatro unidades disponibles y se solicita una entrega inicial de diez
- **THEN** se muestra el error de stock y el formulario conserva sus datos para registrar la venta sin entrega o con una cantidad válida

### Requirement: Mostrar movimientos y sus documentos

El detalle SHALL mostrar los movimientos de stock y dinero con su número, fecha y datos, sus estados independientes y una descarga PDF por movimiento documentable. El listado SHALL permitir buscar por número de operación y el detalle SHALL ofrecer impresión.

#### Scenario: Compra con dos recepciones y un pago

- **WHEN** se abre la compra desde el listado
- **THEN** el usuario puede identificar y descargar los dos remitos y el comprobante, e imprimir la operación

#### Scenario: Pérdida de acceso

- **WHEN** el backend rechaza la apertura directa del detalle o la descarga
- **THEN** la pantalla informa que el recurso no está disponible y evita mostrar datos protegidos
