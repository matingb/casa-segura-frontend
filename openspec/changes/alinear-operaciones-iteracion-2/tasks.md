# Tasks

## 1. Alinear contratos con backend

- [x] 1.1 Cerrar estados, elegibilidad, alcance y errores de formularios, acciones y descargas. Definir la presentación de números e historial previo.

## 2. Formularios, detalle y documentos

- [x] 2.1 Incorporar presupuestos de compra y venta, su conversión y la edición y baja de operaciones elegibles.
- [x] 2.2 Ajustar la entrega de venta y sus mensajes de stock, reflejar los precios y descuentos aplicables y conservar recepciones por destino en compras.
- [x] 2.3 Agregar número, búsqueda, impresión, historial por movimiento y descargas autorizadas.
- [x] 2.4 Separar las acciones de traslado y vincular el flujo desde reposición.
- [x] 2.5 Agregar registro de ajustes, desactivación de cuentas y manejo de saldo insuficiente.

## 3. Verificación

- [x] 3.1 Probar carga y conservación del formulario, transiciones, acciones disponibles según permisos y desactivación de cuentas en pruebas de componentes.
- [ ] 3.2 Verificar desde navegador con backend el ciclo completo en cada formulario, el detalle por URL directa, las confirmaciones por PDV, las descargas y la pérdida de acceso.


Compilación y pruebas de componentes verificadas. El cliente se probó
a través del proxy de Next.js con autenticación local, Express y PostgreSQL.
La verificación visual de los recorridos, impresión y descarga queda pendiente
porque el servicio de navegador no estuvo disponible.
