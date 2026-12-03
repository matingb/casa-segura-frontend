export interface CuentaFinanciera {
  id: string;
  activa?: boolean;
  nombre: string;
  saldoInicial: number;
  saldoActual: number;
  porcentajeExtra: number;
  createdAt: string;
  updatedAt: string;
}
