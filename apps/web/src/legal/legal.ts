/**
 * Datos legales que se publican en la web. Único sitio donde cambiarlos.
 * Proceden del aviso legal del club: https://vallekasbasket.com/aviso-legal/
 */
export const LEGAL_ENTITY = {
  name: 'CDE Vallekas Basket',
  taxId: 'G72435225',
  address: 'Calle Altos de Cabrejas, 7, 28038 Madrid',
  email: 'info@vallekasbasket.com',
};

/**
 * Versión de los textos, que es su fecha. Se guarda con cada registro como
 * prueba de qué se aceptó: cámbiala siempre que cambie el contenido de
 * `/privacidad` o `/aviso-legal`, y solo entonces.
 */
export const LEGAL_VERSION = '2026-12-27';

export const LEGAL_VERSION_LABEL = new Date(`${LEGAL_VERSION}T12:00:00Z`).toLocaleDateString(
  'es-ES',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' },
);

export const LEGAL_LINKS = [
  { to: '/privacidad', label: 'Privacidad' },
  { to: '/aviso-legal', label: 'Aviso legal y condiciones' },
  { to: '/cookies', label: 'Cookies' },
];
