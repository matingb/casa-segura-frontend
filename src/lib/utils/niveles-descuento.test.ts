import { describe, expect, it } from 'vitest';
import { formatoDescuentosCadena, detalleLargo, detalleCorto } from './niveles-descuento';
import { AporteDescuentoLista } from '../types/ListaPreciosCliente';

describe('niveles-descuento', () => {
  describe('formatoDescuentosCadena', () => {
    it('muestra "0,00%" cuando no hay descuentos', () => {
      expect(formatoDescuentosCadena([])).toBe('0,00%');
      expect(formatoDescuentosCadena([], 0)).toBe('0,00%');
    });

    it('formatea un descuento individual con porcentaje', () => {
      const aportes: AporteDescuentoLista[] = [{ nivel: 'sucursal', porcentaje: 10 }];
      expect(formatoDescuentosCadena(aportes)).toBe('10,00%');
    });

    it('formatea múltiples descuentos concatenados con " / "', () => {
      const aportes: AporteDescuentoLista[] = [
        { nivel: 'sucursal', porcentaje: 10 },
        { nivel: 'categoria', porcentaje: 15 },
        { nivel: 'producto', porcentaje: 6 },
      ];
      expect(formatoDescuentosCadena(aportes)).toBe('10,00% / 15,00% / 6,00%');
    });

    it('ignora aportes con porcentaje 0 o menor', () => {
      const aportes: AporteDescuentoLista[] = [
        { nivel: 'sucursal', porcentaje: 10 },
        { nivel: 'categoria', porcentaje: 0 },
        { nivel: 'producto', porcentaje: 5 },
      ];
      expect(formatoDescuentosCadena(aportes)).toBe('10,00% / 5,00%');
    });

    it('usa el descuento total como fallback si no hay aportes pero sí total', () => {
      expect(formatoDescuentosCadena([], 12.5)).toBe('12,50%');
    });
  });

  describe('detalleLargo (tooltip)', () => {
    it('muestra mensaje por defecto si no hay descuentos', () => {
      expect(detalleLargo([])).toBe('Sin descuentos: se usa el precio de lista.');
    });

    it('muestra el nombre y porcentaje de un nivel', () => {
      const aportes: AporteDescuentoLista[] = [{ nivel: 'sucursal', porcentaje: 10 }];
      expect(detalleLargo(aportes)).toBe('Sucursal: 10,00%');
    });

    it('muestra la descripción de cada descuento en líneas separadas', () => {
      const aportes: AporteDescuentoLista[] = [
        { nivel: 'sucursal', porcentaje: 10 },
        { nivel: 'categoria', porcentaje: 15 },
        { nivel: 'producto', porcentaje: 6 },
      ];
      expect(detalleLargo(aportes)).toBe('Sucursal: 10,00%\nCategoría: 15,00%\nProducto: 6,00%');
    });

    it('funciona con niveles de cliente', () => {
      const aportes: AporteDescuentoLista[] = [
        { nivel: 'sucursal', porcentaje: 10 },
        { nivel: 'region-cliente', porcentaje: 5 },
        { nivel: 'cliente', porcentaje: 3 },
      ];
      expect(detalleLargo(aportes)).toBe('Sucursal: 10,00%\nRegión: 5,00%\nCliente: 3,00%');
    });

    it('muestra fallback con descuento total si no hay aportes específicos', () => {
      expect(detalleLargo([], 15)).toBe('Descuento: 15,00%');
    });
  });

  describe('detalleCorto', () => {
    it('devuelve los aportes separados por punto medio', () => {
      const aportes: AporteDescuentoLista[] = [
        { nivel: 'sucursal', porcentaje: 10 },
        { nivel: 'categoria', porcentaje: 15 },
      ];
      expect(detalleCorto(aportes)).toBe('Sucursal 10,00% · Categoría 15,00%');
    });
  });
});
