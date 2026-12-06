import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CategoriasConfiguracion from './CategoriasConfiguracion';
import { clasificacionClient } from '../../../../lib/api/clasificacion.client';
import { ToastProvider } from '../../../../context/ToastContext';

vi.mock('../../../../lib/api/clasificacion.client', () => ({
  clasificacionClient: {
    obtenerTipos: vi.fn(),
    obtenerSubtipos: vi.fn(),
    crearTipo: vi.fn(),
    eliminarTipo: vi.fn(),
    renombrarTipo: vi.fn(),
    crearSubtipo: vi.fn(),
    eliminarSubtipo: vi.fn(),
    renombrarSubtipo: vi.fn(),
    setDescuentoGeneral: vi.fn(),
    setDescuentoSucursal: vi.fn(),
    eliminarDescuentoSucursal: vi.fn(),
  },
}));

// Referencias mínimas de los puntos de venta permitidos para las excepciones globales.
vi.mock('../../../../lib/api/sucursal.client', () => ({
  sucursalClient: {
    obtenerReferenciasGlobales: vi.fn().mockResolvedValue([
      { id: 'suc1', nombre: 'Casa Central', esCentral: true, activo: true },
      { id: 'suc2', nombre: 'Sucursal Mendoza', esCentral: false, activo: true },
    ]),
  },
}));

describe('CategoriasConfiguracion', () => {
  const mockTipos = [
    { id: 't1', nombre: 'Herramientas', descuentoGeneral: null, descuentosSucursal: [] },
    { id: 't2', nombre: 'Seguridad', descuentoGeneral: null, descuentosSucursal: [] },
  ];
  const mockSubtipos = [
    { id: 's1', tipoId: 't1', nombre: 'Manuales', descuentoGeneral: null, descuentosSucursal: [] },
    { id: 's2', tipoId: 't2', nombre: 'Candados', descuentoGeneral: null, descuentosSucursal: [] },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue(mockTipos);
    vi.mocked(clasificacionClient.obtenerSubtipos).mockResolvedValue(mockSubtipos);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  const renderComponent = () =>
    render(
      <ToastProvider>
        <CategoriasConfiguracion />
      </ToastProvider>
    );

  it('renderiza la lista de categorías y sus cantidades', async () => {
    renderComponent();

    expect(await screen.findByText('Herramientas')).toBeInTheDocument();
    expect(screen.getByText('Seguridad')).toBeInTheDocument();
    expect(screen.getAllByText('1 subcategoría').length).toBe(2);
  });

  it('permite desplegar una categoría para ver sus subcategorías', async () => {
    renderComponent();

    await screen.findByText('Herramientas');
    expect(screen.queryByText('Manuales')).not.toBeInTheDocument();

    // Clic en la fila de la categoría para expandir
    fireEvent.click(screen.getByText('Herramientas'));

    expect(await screen.findByText('Manuales')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Subcategorías' })).toBeInTheDocument();
    const subtipo = screen.getByRole('button', { name: 'Manuales' });
    expect(subtipo).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(subtipo);
    expect(subtipo).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Descuento general de la categoría')).toBeInTheDocument();
    expect(screen.getByText('Descuento general de la subcategoría')).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('permite crear una nueva categoría', async () => {
    vi.mocked(clasificacionClient.crearTipo).mockResolvedValue({ id: 't3', nombre: 'Iluminación', descuentoGeneral: null, descuentosSucursal: [] });

    renderComponent();
    await screen.findByText('Herramientas');

    // Clic en el botón superior "+ Nueva categoría"
    fireEvent.click(screen.getByRole('button', { name: /nueva categoría/i }));

    const input = screen.getByLabelText('Nombre de la categoría');
    fireEvent.change(input, { target: { value: 'Iluminación' } });
    fireEvent.click(screen.getByRole('button', { name: /crear categoría/i }));

    await waitFor(() => {
      expect(clasificacionClient.crearTipo).toHaveBeenCalledWith('Iluminación');
    });
  });

  it('permite eliminar una categoría con confirmación', async () => {
    vi.mocked(clasificacionClient.eliminarTipo).mockResolvedValue();

    renderComponent();
    await screen.findByText('Herramientas');

    const deleteBtn = screen.getByLabelText('Eliminar categoría Herramientas');
    fireEvent.click(deleteBtn);

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(clasificacionClient.eliminarTipo).toHaveBeenCalledWith('t1');
    });
  });

  it('permite agregar una subcategoría a una categoría', async () => {
    vi.mocked(clasificacionClient.crearSubtipo).mockResolvedValue({
      id: 's3',
      tipoId: 't1',
      nombre: 'Eléctricas',
      descuentoGeneral: null,
      descuentosSucursal: [],
    });

    renderComponent();
    await screen.findByText('Herramientas');

    expect(screen.queryByLabelText('Agregar subcategoría a Herramientas')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Herramientas'));
    const agregar = screen.getByRole('button', { name: 'Agregar subcategoría a Herramientas' });
    expect(agregar.parentElement?.lastElementChild).toBe(agregar);
    fireEvent.click(agregar);

    const input = screen.getByLabelText('Nombre de la subcategoría');
    fireEvent.change(input, { target: { value: 'Eléctricas' } });
    // El editor de descuentos tiene su propio "Guardar": buscamos el del formulario
    // de la subcategoría, que es el submit que acompaña a este input.
    const form = input.closest('form')!;
    fireEvent.click(within(form).getByRole('button', { name: /guardar/i }));

    await waitFor(() => {
      expect(clasificacionClient.crearSubtipo).toHaveBeenCalledWith('t1', 'Eléctricas');
    });
  });

  it('permite eliminar una subcategoría con confirmación', async () => {
    vi.mocked(clasificacionClient.eliminarSubtipo).mockResolvedValue();

    renderComponent();
    await screen.findByText('Herramientas');
    fireEvent.click(screen.getByText('Herramientas'));

    await screen.findByText('Manuales');

    const deleteSubBtn = screen.getByLabelText('Eliminar subcategoría Manuales');
    fireEvent.click(deleteSubBtn);

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(clasificacionClient.eliminarSubtipo).toHaveBeenCalledWith('s1');
    });
  });

  it('permite renombrar una categoría', async () => {
    vi.mocked(clasificacionClient.renombrarTipo).mockResolvedValue();

    renderComponent();
    await screen.findByText('Herramientas');

    fireEvent.click(screen.getByLabelText('Editar categoría Herramientas'));
    const input = screen.getByLabelText('Nombre de la categoría');
    expect(input).toHaveValue('Herramientas');
    fireEvent.change(input, { target: { value: 'Herramientas eléctricas' } });
    fireEvent.click(within(input.closest('form')!).getByRole('button', { name: /guardar/i }));

    await waitFor(() => {
      expect(clasificacionClient.renombrarTipo).toHaveBeenCalledWith('t1', 'Herramientas eléctricas');
    });
  });

  it('permite renombrar una subcategoría', async () => {
    vi.mocked(clasificacionClient.renombrarSubtipo).mockResolvedValue();

    renderComponent();
    await screen.findByText('Herramientas');
    fireEvent.click(screen.getByText('Herramientas'));
    await screen.findByText('Manuales');

    fireEvent.click(screen.getByLabelText('Editar subcategoría Manuales'));
    const input = screen.getByLabelText('Nombre de la subcategoría');
    fireEvent.change(input, { target: { value: 'Manuales pro' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(clasificacionClient.renombrarSubtipo).toHaveBeenCalledWith('s1', 'Manuales pro');
    });
  });

  it('ofrece todas las sucursales de la empresa para el descuento por sucursal', async () => {
    renderComponent();
    await screen.findByText('Herramientas');
    fireEvent.click(screen.getByText('Herramientas'));

    fireEvent.click(await screen.findByRole('button', { name: /agregar sucursal/i }));
    fireEvent.focus(screen.getByRole('combobox'));

    expect(await screen.findByRole('option', { name: 'Sucursal Mendoza' })).toBeInTheDocument();
  });

  it('solo envía un cambio al aplicar 0% de descuento general si había un valor guardado', async () => {
    renderComponent();
    fireEvent.click(await screen.findByText('Herramientas'));
    const editarGeneral = 'Editar descuento general de Herramientas';
    const etiquetaGeneral = 'Descuento general de la categoría';
    expect(screen.getByText('Sin descuento')).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    expect(screen.queryByText('No hay cambios para guardar.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: editarGeneral }));
    fireEvent.change(screen.getByRole('spinbutton', { name: etiquetaGeneral }), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('Sin descuento')).toBeInTheDocument();
    expect(clasificacionClient.setDescuentoGeneral).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: editarGeneral }));
    fireEvent.change(screen.getByRole('spinbutton', { name: etiquetaGeneral }), { target: { value: '12.5' } });
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([{ ...mockTipos[0], descuentoGeneral: 12.5 }]);
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(screen.getAllByText('12,50% de descuento')).toHaveLength(2));
    expect(clasificacionClient.setDescuentoGeneral).toHaveBeenCalledWith('tipos', 't1', 12.5);

    fireEvent.click(screen.getByRole('button', { name: editarGeneral }));
    const campo = screen.getByRole('spinbutton', { name: etiquetaGeneral });
    expect(campo).toHaveValue(12.5);
    fireEvent.change(campo, { target: { value: '0' } });
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue(mockTipos);
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('Sin descuento')).toBeInTheDocument();
    expect(clasificacionClient.setDescuentoGeneral).toHaveBeenLastCalledWith('tipos', 't1', null);
  });

  it('aplicar 0% elimina una excepción existente y no crea una nueva', async () => {
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([
      {
        ...mockTipos[0],
        descuentosSucursal: [
          { id: 'd1', sucursalId: 'suc1', sucursalNombre: 'Casa Central', porcentaje: 10 },
        ],
      },
    ]);
    renderComponent();
    fireEvent.click(await screen.findByText('Herramientas'));
    fireEvent.click(screen.getByRole('button', { name: 'Agregar sucursal' }));
    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Sucursal Mendoza' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Descuento' }), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(clasificacionClient.setDescuentoSucursal).not.toHaveBeenCalled();
    expect(clasificacionClient.eliminarDescuentoSucursal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Editar descuento de Casa Central' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Descuento' }), { target: { value: '0' } });
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue(mockTipos);
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('No hay descuentos por sucursal.')).toBeInTheDocument();
    expect(clasificacionClient.setDescuentoSucursal).not.toHaveBeenCalled();
    expect(clasificacionClient.eliminarDescuentoSucursal).toHaveBeenCalledExactlyOnceWith('d1');
  });

  it('muestra los descuentos como chips y reemplaza la excepción cuando cambia de sucursal', async () => {
    const categoria = { ...mockTipos[0], descuentoGeneral: 5 };
    const descuentoOriginal = { id: 'd1', sucursalId: 'suc1', sucursalNombre: 'Casa Central', porcentaje: 10 };
    const descuentoNuevo = { id: 'd2', sucursalId: 'suc2', sucursalNombre: 'Sucursal Mendoza', porcentaje: 15 };
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([
      { ...categoria, descuentosSucursal: [descuentoOriginal] },
    ]);

    renderComponent();
    const encabezado = await screen.findByRole('button', { name: /Herramientas.*5,00% de descuento/ });
    fireEvent.click(encabezado);
    expect(screen.getByText('Casa Central')).toBeInTheDocument();
    expect(screen.getByText('10,00% de descuento')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar descuento de Casa Central' }));
    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Sucursal Mendoza' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Descuento' }), { target: { value: '15' } });

    vi.mocked(clasificacionClient.eliminarDescuentoSucursal).mockRejectedValueOnce(new Error('Error al quitar el descuento de origen'));
    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([
      { ...categoria, descuentosSucursal: [descuentoOriginal, descuentoNuevo] },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('15,00% de descuento')).toBeInTheDocument();
    expect(clasificacionClient.setDescuentoSucursal).toHaveBeenCalledWith('tipos', 't1', 'suc2', 15);
    expect(clasificacionClient.eliminarDescuentoSucursal).toHaveBeenCalledWith('d1');

    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([{ ...categoria, descuentosSucursal: [descuentoNuevo] }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
    expect(clasificacionClient.setDescuentoSucursal).toHaveBeenCalledTimes(1);
    expect(clasificacionClient.eliminarDescuentoSucursal).toHaveBeenCalledTimes(2);
    expect(clasificacionClient.eliminarDescuentoSucursal).toHaveBeenLastCalledWith('d1');

    vi.mocked(clasificacionClient.obtenerTipos).mockResolvedValue([categoria]);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar descuento de Sucursal Mendoza' }));
    await waitFor(() => {
      expect(screen.queryByText('15,00% de descuento')).not.toBeInTheDocument();
    });
    expect(clasificacionClient.eliminarDescuentoSucursal).toHaveBeenCalledWith('d2');
  });
});
