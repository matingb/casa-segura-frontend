import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CeldaMargen from './CeldaMargen';

describe('CeldaMargen', () => {
  it('calcula el margen a partir de los importes en pesos', () => {
    render(<CeldaMargen precioArs="150.00" costoArs="100.00" />);
    expect(screen.getByText('33,33%')).toBeInTheDocument();
  });

  it('permite calcular en USD cuando no hay conversión a pesos', () => {
    render(<CeldaMargen precioUsd="10.0000" costoUsd="6.0000" />);
    expect(screen.getByText('40,00%')).toBeInTheDocument();
  });

  it('omite el cálculo si los importes disponibles son de monedas distintas', () => {
    render(<CeldaMargen precioUsd="10.0000" costoArs="6000.00" />);
    expect(screen.getByText('—')).toHaveAttribute('title', expect.stringContaining('misma moneda'));
  });

  it.each([
    [10, '90,00%'],
    [10.5, '89,50%'],
    [10.24, '89,76%'],
  ])('muestra dos decimales con un precio de 100 y un costo de %s', (costo, esperado) => {
    render(<CeldaMargen precioArs={100} costoArs={costo} minimoDecimales={2} />);
    expect(screen.getByText(esperado)).toBeInTheDocument();
  });

  it('conserva un margen negativo cuando el precio queda por debajo del costo', () => {
    render(<CeldaMargen precioArs={80} costoArs={100} />);
    expect(screen.getByText('-25,00%')).toBeInTheDocument();
  });
});
