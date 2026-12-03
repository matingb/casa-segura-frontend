# Traslados de stock

## Purpose

Mostrar cuándo una mercadería queda pendiente de despacho, está en tránsito o fue recibida en la sucursal destino.

## ADDED Requirements

### Requirement: Acciones del traslado por etapa

La interfaz SHALL mostrar origen, destino y etapa del traslado. SHALL ofrecer despachar a quien pueda operar en origen y recibir a quien pueda operar en destino, según el estado y los permisos informados por el servicio.

#### Scenario: Usuarios distintos operan en origen y destino

- **WHEN** el usuario de origen confirma el despacho y el de destino abre el detalle
- **THEN** origen ve el despacho confirmado, destino puede recibir y ambos ven el avance que permite su alcance

#### Scenario: El traslado cambió desde que se abrió

- **WHEN** se rechaza la confirmación porque ya cambió su etapa o se perdió el acceso
- **THEN** la interfaz informa el motivo y actualiza el estado o el acceso al detalle

### Requirement: Crear un traslado desde un pedido

El detalle de reposición SHALL ofrecer crear un traslado cuando esté habilitado y precargar los datos del pedido para elegir el origen y revisar las cantidades.

#### Scenario: Pedido accesible en el destino

- **WHEN** el usuario elige crear traslado y confirma los datos válidos
- **THEN** puede consultar el traslado y su referencia al pedido
