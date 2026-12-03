# Ajustes y saldos

## Purpose

Permitir cargar correcciones de inventario o dinero y entender su efecto al consultar una operación o una cuenta.

## ADDED Requirements

### Requirement: Registrar un ajuste con motivo

La interfaz SHALL permitir elegir ajuste de stock o de dinero, dirección del impacto, destino, cantidad o monto y motivo libre. SHALL mostrar el ajuste y su movimiento en el historial aplicable.

#### Scenario: Merma de mercadería

- **WHEN** se confirma un ajuste de salida de dos unidades en una sucursal autorizada
- **THEN** el detalle muestra la cantidad, el PDV y el motivo cargado

### Requirement: Usar cuentas habilitadas e informar saldo insuficiente

La interfaz SHALL ofrecer cuentas habilitadas del tenant para nuevos impactos, permitir desactivar cuentas y conservar el acceso a su historial. SHALL mostrar el error del backend si un débito excede el saldo.

#### Scenario: Saldo cambia antes de guardar

- **WHEN** el backend rechaza un pago o egreso por saldo insuficiente
- **THEN** se informa la causa y se conservan los datos del formulario para corregir la solicitud

#### Scenario: Cuenta desactivada

- **WHEN** se desactiva una cuenta con movimientos existentes
- **THEN** desaparece de los selectores de nuevos movimientos y su historial sigue consultable
