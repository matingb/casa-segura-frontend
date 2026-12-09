'use client';

import { useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Package,
  Pencil,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  StickyNote,
  Truck,
} from 'lucide-react';
import ActionMenu, { type ActionMenuItem } from '../../../../../components/ui/ActionMenu/ActionMenu';
import Button from '../../../../../components/ui/Button/Button';
import type { PedidoReposicion } from '../../../../../lib/types/PedidoReposicion';
import { formatFecha, formatHace } from '../../../../../lib/utils/formatters';
import {
  agruparPedidosPorSeccion,
  describirAvance,
  seccionDelPedido,
  type SeccionPedido,
  SECCIONES_CENTRAL,
  SECCIONES_PDV,
  unidadesSinCubrir,
} from '../../_lib/logicaReposicion';
import BarraAvance, { LeyendaAvance } from '../BarraAvance/BarraAvance';
import UrgenciaTag from '../UrgenciaTag/UrgenciaTag';
import styles from './PedidosLista.module.css';

interface PedidosListaProps {
  pedidos: PedidoReposicion[];
  esCentral: boolean;
  puedeRecibirEnPdv: (sucursalId: string) => boolean;
  expandidos: Record<string, boolean>;
  onToggleExpandido: (pedidoId: string) => void;
  onVerDetalle: (pedidoId: string) => void;
  onNuevoPedido: () => void;
  onEditarPedido?: (pedido: PedidoReposicion) => void;
  onMarcarEnRevision?: (pedido: PedidoReposicion) => void;
  onCubrirPedido?: (pedido: PedidoReposicion) => void;
  onAbrirProductoEnCompras?: (productoId: string) => void;
  onLiberarReserva?: (pedido: PedidoReposicion) => void;
  onEnviarRemito?: (pedido: PedidoReposicion) => void;
  onConfirmarRecepcion?: (pedido: PedidoReposicion) => void;
}

function seccionesPlegadasIniciales(): Partial<Record<SeccionPedido, boolean>> {
  const plegadas: Partial<Record<SeccionPedido, boolean>> = {};
  for (const s of [...SECCIONES_CENTRAL, ...SECCIONES_PDV]) {
    if (s.plegadaPorDefecto) plegadas[s.clave] = true;
  }
  return plegadas;
}

export default function PedidosLista({
  pedidos,
  esCentral,
  puedeRecibirEnPdv,
  expandidos,
  onToggleExpandido,
  onVerDetalle,
  onNuevoPedido,
  onEditarPedido,
  onMarcarEnRevision,
  onCubrirPedido,
  onAbrirProductoEnCompras,
  onLiberarReserva,
  onEnviarRemito,
  onConfirmarRecepcion,
}: PedidosListaProps) {
  const [plegadas, setPlegadas] = useState(seccionesPlegadasIniciales);

  if (pedidos.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Package size={28} aria-hidden="true" className={styles.emptyIcon} />
        <p className={styles.emptyTitle}>No hay pedidos de reposición para los filtros actuales.</p>
        <Button variant="secondary" onClick={onNuevoPedido}>
          Nuevo pedido
        </Button>
      </div>
    );
  }

  const grupos = agruparPedidosPorSeccion(pedidos, esCentral, (sucursalId) =>
    esCentral ? false : puedeRecibirEnPdv(sucursalId)
  );

  const accionesDe = (pedido: PedidoReposicion) => {
    const rc = pedido.resumenCantidades;
    const puedeRecibir = !esCentral && puedeRecibirEnPdv(pedido.sucursalId);
    const seccion = seccionDelPedido(pedido, esCentral, puedeRecibir);
    const sinCubrir = unidadesSinCubrir(pedido);
    const cerrado = seccion === 'recibido';

    let principal: ReactNode = null;
    const menu: ActionMenuItem[] = [
      { label: 'Ver detalle', icon: <Eye size={14} />, onSelect: () => onVerDetalle(pedido.id) },
    ];

    if (seccion === 'enviar' && onEnviarRemito) {
      principal = (
        <button type="button" className={styles.btnPrincipal} onClick={() => onEnviarRemito(pedido)}>
          <Truck size={14} aria-hidden="true" />
          Enviar {rc.listoParaEnviar} u.
        </button>
      );
    } else if (seccion === 'revisar' && onMarcarEnRevision) {
      principal = (
        <button
          type="button"
          className={styles.btnSecundario}
          onClick={() => onMarcarEnRevision(pedido)}
          title="Bloquea la edición del punto de venta"
        >
          Marcar en revisión
        </button>
      );
    } else if (seccion === 'cubrir' && onCubrirPedido) {
      principal = (
        <button type="button" className={styles.btnSecundario} onClick={() => onCubrirPedido(pedido)}>
          Cubrir {sinCubrir} u.
        </button>
      );
    } else if (seccion === 'recibir' && onConfirmarRecepcion) {
      principal = (
        <button
          type="button"
          className={styles.btnPrincipal}
          onClick={() => onConfirmarRecepcion(pedido)}
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          Recibir {rc.enTransito} u.
        </button>
      );
    } else if (seccion === 'pendiente' && onEditarPedido) {
      principal = (
        <button type="button" className={styles.btnSecundario} onClick={() => onEditarPedido(pedido)}>
          Editar
        </button>
      );
    }

    if (esCentral && !cerrado) {
      if (rc.listoParaEnviar > 0 && onLiberarReserva) {
        menu.push({
          label: 'Liberar reserva',
          icon: <RotateCcw size={14} />,
          onSelect: () => onLiberarReserva(pedido),
        });
      }
      if (!pedido.enRevision && seccion !== 'revisar' && onMarcarEnRevision) {
        menu.push({
          label: 'Marcar en revisión',
          icon: <ShieldCheck size={14} />,
          onSelect: () => onMarcarEnRevision(pedido),
        });
      }
      if (pedido.enRevision && sinCubrir > 0 && seccion !== 'cubrir' && onCubrirPedido) {
        menu.push({
          label: `Cubrir ${sinCubrir} u. en Compras`,
          icon: <ShoppingCart size={14} />,
          onSelect: () => onCubrirPedido(pedido),
        });
      }
    }
    if (!esCentral) {
      if (pedido.editablePorPdv && seccion !== 'pendiente' && onEditarPedido) {
        menu.push({ label: 'Editar', icon: <Pencil size={14} />, onSelect: () => onEditarPedido(pedido) });
      }
      if (puedeRecibir && rc.enTransito > 0 && seccion !== 'recibir' && onConfirmarRecepcion) {
        menu.push({
          label: `Recibir ${rc.enTransito} u.`,
          icon: <CheckCircle2 size={14} />,
          onSelect: () => onConfirmarRecepcion(pedido),
        });
      }
    }

    return { principal, menu };
  };

  return (
    <div className={styles.lista}>
      <LeyendaAvance esCentral={esCentral} />

      {grupos.map(({ seccion, pedidos: pedidosSeccion }) => {
        const plegada = Boolean(plegadas[seccion.clave]);
        return (
          <section key={seccion.clave} className={styles.seccion}>
            <button
              type="button"
              className={styles.seccionHeader}
              aria-expanded={!plegada}
              onClick={() => setPlegadas((prev) => ({ ...prev, [seccion.clave]: !plegada }))}
            >
              {plegada ? <ChevronRight size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
              <span className={styles.seccionTitulo}>{seccion.titulo}</span>
              <span className={styles.seccionConteo}>{pedidosSeccion.length}</span>
            </button>

            {!plegada && (
              <ul className={styles.filas}>
                {pedidosSeccion.map((pedido) => {
                  const expandido = Boolean(expandidos[pedido.id]);
                  const lineas = pedido.items ?? [];
                  const rc = pedido.resumenCantidades;
                  const { principal, menu } = accionesDe(pedido);
                  const primerProducto = lineas[0]?.productoNombre ?? pedido.productoNombre;
                  const otrosProductos = Math.max(0, lineas.length - 1);

                  return (
                    <li key={pedido.id} className={styles.item}>
                      <div className={styles.fila}>
                        <button
                          type="button"
                          className={styles.chevron}
                          onClick={() => onToggleExpandido(pedido.id)}
                          aria-expanded={expandido}
                          aria-label={`${expandido ? 'Ocultar' : 'Ver'} productos de ${pedido.numero}`}
                        >
                          {expandido ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>

                        <button type="button" className={styles.numero} onClick={() => onVerDetalle(pedido.id)}>
                          {pedido.numero}
                        </button>

                        <span className={styles.producto} title={lineas.map((l) => l.productoNombre).join(', ')}>
                          <span className={styles.productoNombre}>{primerProducto}</span>
                          {otrosProductos > 0 && <span className={styles.otros}>+{otrosProductos}</span>}
                        </span>

                        <span className={styles.meta}>
                          {esCentral && <span className={styles.sucursal}>{pedido.sucursalNombre}</span>}
                          <span title={formatFecha(pedido.fecha)}>{formatHace(pedido.fecha)}</span>
                          <UrgenciaTag urgencia={pedido.urgencia} />
                          {pedido.notas && (
                            <span className={styles.notaIcono} title={`Nota: ${pedido.notas}`}>
                              <StickyNote size={13} aria-label="Tiene nota" />
                            </span>
                          )}
                        </span>

                        <span className={styles.avance}>
                          <BarraAvance
                            desglose={pedido.desgloseEstados}
                            total={rc.solicitado}
                            enCompra={rc.enCompra}
                            esCentral={esCentral}
                          />
                          <span className={styles.avanceTexto}>
                            {rc.recibido}/{rc.solicitado}
                          </span>
                        </span>

                        <span className={styles.acciones}>
                          {principal}
                          <ActionMenu items={menu} label={`Acciones de ${pedido.numero}`} />
                        </span>
                      </div>

                      {expandido && (
                        <div className={styles.detalle}>
                          {pedido.notas && <p className={styles.nota}>Nota: {pedido.notas}</p>}
                          {lineas.map((linea) => {
                            const pendienteCompras = (linea.pendienteCompras ?? 0) > 0;
                            return (
                              <div key={linea.id} className={styles.linea}>
                                <span className={styles.lineaProducto}>
                                  <span className={styles.lineaNombre}>{linea.productoNombre}</span>
                                  <span className={styles.lineaCodigo}>
                                    {linea.productoCodigo}
                                    {linea.productoMarca ? ` · ${linea.productoMarca}` : ''}
                                  </span>
                                </span>
                                <span className={styles.lineaAvance}>
                                  <BarraAvance
                                    desglose={linea.desgloseEstados}
                                    total={linea.cantidad}
                                    enCompra={linea.cantidadEnCompra}
                                    esCentral={esCentral}
                                    compacta
                                  />
                                </span>
                                <span className={styles.lineaTexto}>
                                  <span className={styles.lineaCantidad}>{linea.cantidad} u.</span>
                                  {describirAvance(linea.desgloseEstados, linea.cantidadEnCompra, esCentral).join(' · ')}
                                </span>
                                <span className={styles.lineaAccion}>
                                  {esCentral && pendienteCompras && onAbrirProductoEnCompras && (
                                    <button
                                      type="button"
                                      className={styles.link}
                                      onClick={() => onAbrirProductoEnCompras(linea.productoId)}
                                    >
                                      Cubrir
                                    </button>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
