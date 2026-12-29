import { Link } from 'react-router-dom';
import { LEGAL_ENTITY } from '../../legal/legal';
import LegalLayout, { LegalEmail } from './LegalLayout';

/** Aviso legal (LSSI, art. 10) y condiciones de uso. */
export default function LegalNoticePage() {
  return (
    <LegalLayout
      title="Aviso legal y condiciones de uso"
      lead="Quién está detrás de VKB Academy y las reglas para usarla."
    >
      <h2>Titular</h2>
      <ul>
        <li>
          <strong>Nombre:</strong> {LEGAL_ENTITY.name}
        </li>
        <li>
          <strong>NIF:</strong> {LEGAL_ENTITY.taxId}
        </li>
        <li>
          <strong>Domicilio:</strong> {LEGAL_ENTITY.address}
        </li>
        <li>
          <strong>Email:</strong> <LegalEmail />
        </li>
      </ul>

      <h2>Qué es VKB Academy</h2>
      <p>
        Una aplicación de apoyo al estudio para alumnos de ESO y Bachillerato vinculados al club.
        No es un centro de enseñanza oficial, y sus certificados acreditan el trabajo hecho en la
        aplicación: no son títulos oficiales.
      </p>

      <h2>Las cuentas</h2>
      <ul>
        <li>
          Las crea el padre, madre o tutor legal del alumno, que declara serlo y acepta estas
          condiciones y la <Link to="/privacidad">política de privacidad</Link>.
        </li>
        <li>Cada cuenta es de un solo alumno. No se debe compartir la contraseña.</li>
        <li>
          Se puede pedir la baja en cualquier momento escribiendo a <LegalEmail />. La baja borra el
          progreso y los certificados, así que conviene descargarlos antes.
        </li>
      </ul>

      <h2>Precio</h2>
      <p>
        El club informa del precio a las familias. Crear una cuenta en esta web no genera ningún
        cobro ni obliga a pagar nada: cualquier pago se acordará antes con el club, con el importe
        total y las condiciones de baja y devolución por escrito.
      </p>

      <h2>Contenido hecho con inteligencia artificial</h2>
      <p>
        Los cursos de estudio, los apuntes, los ejercicios, los exámenes y las respuestas de «Dudas»
        se generan con inteligencia artificial y pueden contener errores. Sirven para practicar;
        ante la duda, valen el libro de texto y el profesor del alumno.
      </p>

      <h2>Uso correcto</h2>
      <p>No está permitido:</p>
      <ul>
        <li>usar la aplicación para insultar, acosar o hacerse pasar por otra persona;</li>
        <li>
          escribir o subir en «Dudas» datos o fotos de otras personas, o contenido violento, sexual
          o ilegal;
        </li>
        <li>hacer trampas para conseguir puntos o intentar entrar en cuentas ajenas.</li>
      </ul>
      <p>
        Si ocurre, el club puede retirar los puntos o cerrar la cuenta, después de avisar a la
        familia salvo que sea urgente.
      </p>

      <h2>Puntos y premios</h2>
      <p>
        Los puntos no tienen valor en dinero ni se pueden vender o traspasar. Los premios los
        entrega el club en mano y dependen de las existencias. Si un premio se agota después de
        canjearlo, el club ofrecerá otro equivalente o devolverá los puntos.
      </p>

      <h2>Propiedad del contenido</h2>
      <p>
        El nombre, los logotipos y el contenido de la aplicación pertenecen al club o a quienes le
        han dado permiso para usarlos. Los vídeos de YouTube son de sus autores. Los alumnos pueden
        usar sus apuntes, ejercicios y certificados para estudiar, pero no venderlos.
      </p>

      <h2>Disponibilidad</h2>
      <p>
        Intentamos que la aplicación funcione siempre, pero puede haber cortes por mantenimiento o
        por fallos de los proveedores. Nada de lo que se dice aquí limita los derechos que la ley
        reconoce a los consumidores.
      </p>

      <h2>Cambios y ley aplicable</h2>
      <p>
        Si cambian estas condiciones de forma importante, avisaremos a las familias por email. Se
        aplica la ley española y, en caso de conflicto, son competentes los juzgados del domicilio
        del consumidor.
      </p>
    </LegalLayout>
  );
}
