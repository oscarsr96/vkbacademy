import { Link } from 'react-router-dom';
import LegalLayout, { LegalEmail } from './LegalLayout';

export default function CookiesPage() {
  return (
    <LegalLayout
      title="Cookies"
      lead="VKB Academy no usa cookies de publicidad ni de análisis. Por eso no verás un aviso para aceptarlas."
    >
      <h2>Lo que guardamos en tu navegador</h2>
      <p>
        Solo un dato propio, llamado <code>vkb-auth</code>, en el almacenamiento local del
        navegador. Contiene la sesión, los datos básicos del usuario y su academia, y sirve para no
        tener que entrar cada vez. Es imprescindible para usar la aplicación, así que la ley no
        exige pedir permiso. Al cerrar sesión, esta deja de estar guardada.
      </p>

      <h2>Servicios de otras empresas</h2>
      <ul>
        <li>
          <strong>YouTube (Google):</strong> algunas lecciones y apuntes incluyen vídeos. Los
          cargamos en el modo de privacidad mejorada de YouTube, pero al reproducirlos Google puede
          guardar información en tu navegador según su{' '}
          <a href="https://policies.google.com/privacy?hl=es" target="_blank" rel="noreferrer">
            política de privacidad
          </a>
          .
        </li>
        <li>
          <strong>Google Fonts:</strong> los tipos de letra se descargan de los servidores de
          Google, que reciben tu dirección IP.
        </li>
        <li>
          <strong>Web del club:</strong> el logotipo se carga desde vallekasbasket.com.
        </li>
      </ul>

      <h2>Cómo borrarlo</h2>
      <p>
        Cierra sesión o borra los datos de este sitio desde los ajustes de tu navegador. Si te
        queda alguna duda, escríbenos a <LegalEmail /> o consulta la{' '}
        <Link to="/privacidad">política de privacidad</Link>.
      </p>
    </LegalLayout>
  );
}
