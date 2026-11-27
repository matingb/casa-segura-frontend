import type { StockItem } from '../../../../lib/types/Stock';

const LADO_PIXELES = 128;
const DESCARGAS_SIMULTANEAS = 8;
const TIEMPO_DESCARGA_MS = 8_000;

async function generarMiniatura(url: string): Promise<string | undefined> {
  const respuesta = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(TIEMPO_DESCARGA_MS),
  });
  if (!respuesta.ok) return;

  const imagen = await createImageBitmap(await respuesta.blob());
  try {
    const canvas = document.createElement('canvas');
    canvas.width = LADO_PIXELES;
    canvas.height = LADO_PIXELES;
    const contexto = canvas.getContext('2d');
    if (!contexto) return;

    const escala = LADO_PIXELES / Math.max(imagen.width, imagen.height);
    const ancho = imagen.width * escala;
    const alto = imagen.height * escala;
    contexto.fillStyle = '#fff';
    contexto.fillRect(0, 0, LADO_PIXELES, LADO_PIXELES);
    contexto.drawImage(imagen, (LADO_PIXELES - ancho) / 2, (LADO_PIXELES - alto) / 2, ancho, alto);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    imagen.close();
  }
}

export async function cargarMiniaturasPdf(items: readonly StockItem[]): Promise<Map<string, string>> {
  const urls = new Set(items.map(item => item.imagenUrl).filter(Boolean));
  const pendientes = urls.values();
  const miniaturas = new Map<string, string>();
  await Promise.all(Array.from({ length: Math.min(urls.size, DESCARGAS_SIMULTANEAS) }, async () => {
    for (const url of pendientes) {
      try {
        const miniatura = await generarMiniatura(url);
        if (miniatura) miniaturas.set(url, miniatura);
      } catch {
        // Una foto inaccesible o dañada deja la celda vacía.
      }
    }
  }));
  return miniaturas;
}
