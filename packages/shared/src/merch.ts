/**
 * Puntos a la vista o no. Con `false` no se enseñan en ninguna pantalla (ni la lista
 * semanal del grupo, que solo compara puntos). La API los sigue sumando por debajo,
 * así que al ponerlo a `true` cada alumno conserva los suyos.
 */
export const POINTS_ENABLED: boolean = false;

/**
 * Tienda abierta o cerrada. Cerrada no aparece en ningún sitio (menú del alumno,
 * «Canjes» del admin, páginas públicas) y la API rechaza los canjes. Para
 * abrirla, ponlo a `true` junto con `POINTS_ENABLED`: sin puntos no hay qué canjear.
 */
export const SHOP_ENABLED: boolean = false;

// Catálogo de la tienda. Lo pinta la web y lo cobra la API: el precio de un canje
// sale SIEMPRE de aquí, nunca de la petición del cliente.
export interface MerchItem {
  id: string;
  icon: string;
  name: string;
  description: string;
  cost: number;
  color: string;
}

export const MERCH_CATALOG: readonly MerchItem[] = [
  {
    id: 'stickers',
    icon: 'sticker',
    name: 'Pack de stickers VKB',
    description: 'Set de 10 pegatinas exclusivas del club con los logos y jugadores.',
    cost: 100,
    color: '#10b981',
  },
  {
    id: 'bottle',
    icon: 'bottle',
    name: 'Botella termo del club',
    description: 'Botella de acero inoxidable con el escudo de Vallekas Basket. 500 ml.',
    cost: 200,
    color: '#13aff0',
  },
  {
    id: 'cap',
    icon: 'cap',
    name: 'Gorra oficial VKB',
    description: 'Gorra snapback con bordado del logo. Talla única ajustable.',
    cost: 350,
    color: '#ffd24d',
  },
  {
    id: 'shirt',
    icon: 'shirt',
    name: 'Camiseta oficial del club',
    description: 'Camiseta de entrenamiento con tu nombre y el número que elijas.',
    cost: 500,
    color: '#f5911e',
  },
  {
    id: 'ball',
    icon: 'basketball',
    name: 'Balón firmado por el equipo',
    description: 'Balón de baloncesto oficial firmado por todos los jugadores de la plantilla.',
    cost: 1000,
    color: '#cb2027',
  },
];
