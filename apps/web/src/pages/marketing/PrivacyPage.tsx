import { Link } from 'react-router-dom';
import { LEGAL_ENTITY } from '../../legal/legal';
import LegalLayout, { LegalEmail } from './LegalLayout';

/**
 * Política de privacidad. Describe lo que hace el código, no lo que nos
 * gustaría: si cambia qué se guarda, a quién se envía o cuánto dura, hay que
 * cambiar este texto y `LEGAL_VERSION`.
 */
export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Política de privacidad"
      lead="Qué datos guardamos de los alumnos y de sus familias, para qué, quién los ve y cómo pedir que los borremos."
    >
      <h2>En resumen</h2>
      <ul>
        <li>Guardamos lo necesario para que el alumno estudie y vea su progreso.</li>
        <li>No vendemos datos ni mostramos publicidad.</li>
        <li>
          Las preguntas y fotos de «Dudas» las responde una inteligencia artificial de Anthropic,
          una empresa de Estados Unidos. No le enviamos el nombre ni el email del alumno.
        </li>
        <li>
          Puedes pedir una copia de los datos o que los borremos escribiendo a <LegalEmail />.
        </li>
      </ul>

      <h2>Quién es el responsable</h2>
      <p>
        {LEGAL_ENTITY.name}, con NIF {LEGAL_ENTITY.taxId} y domicilio en {LEGAL_ENTITY.address}.
        Para cualquier asunto de privacidad: <LegalEmail />.
      </p>

      <h2>Qué datos tratamos</h2>
      <ul>
        <li>
          <strong>Del padre, madre o tutor legal:</strong> su email, la fecha en que aceptó esta
          política y, si lo pide, su alta en el resumen semanal.
        </li>
        <li>
          <strong>Del alumno:</strong> nombre, usuario, contraseña cifrada, curso, academia y, si
          los tiene, email e imagen de perfil.
        </li>
        <li>
          <strong>De su estudio:</strong> cursos y apuntes que crea, ejercicios, exámenes y notas,
          certificados, días en que ha estudiado, retos, puntos y premios canjeados.
        </li>
        <li>
          <strong>De «Dudas»:</strong> las preguntas que escribe, las respuestas y las fotos que
          sube.
        </li>
        <li>
          <strong>Técnicos:</strong> los que envía cualquier navegador al conectarse, como la
          dirección IP, y el consumo de inteligencia artificial de cada cuenta.
        </li>
      </ul>
      <p>
        No pedimos datos de salud ni otros datos especialmente protegidos. Pedimos a los alumnos
        que no los escriban en «Dudas» ni suban fotos en las que salgan personas.
      </p>

      <h2>Para qué los usamos y con qué base legal</h2>
      <ul>
        <li>
          <strong>Dar el servicio:</strong> crear la cuenta, mostrar el contenido de su curso,
          corregir ejercicios, guardar el progreso y recuperar la contraseña. Base: el
          consentimiento del padre, madre o tutor legal al registrarle.
        </li>
        <li>
          <strong>Adaptar el estudio:</strong> usamos su curso y los temas en los que falla para
          proponerle práctica. No tomamos con ello ninguna decisión con efectos legales o parecidos
          sobre el alumno. Base: el mismo consentimiento.
        </li>
        <li>
          <strong>Enviar el resumen semanal a la familia:</strong> los días que ha estudiado cada
          hijo, su racha y sus certificados. Base: un consentimiento aparte, que se puede retirar
          desde cualquiera de esos correos.
        </li>
        <li>
          <strong>Proteger la aplicación:</strong> evitar abusos y accesos no autorizados. Base:
          nuestro interés legítimo en mantenerla segura.
        </li>
      </ul>

      <h2>Menores de edad</h2>
      <p>
        Las cuentas de los alumnos las crea su padre, madre o tutor legal, que declara serlo y
        acepta esta política. Si crees que alguien ha registrado a un menor sin permiso,
        escríbenos y borraremos la cuenta.
      </p>

      <h2>La inteligencia artificial</h2>
      <p>
        Los cursos de estudio, los apuntes, los ejercicios, los exámenes y las respuestas de
        «Dudas» los genera Claude, un modelo de Anthropic. Para responder le enviamos la pregunta,
        la foto si la hay, los últimos mensajes de la conversación, el curso del alumno, los temas
        que estudia y aquellos en los que falla. No le enviamos su nombre, su usuario ni su email,
        salvo que él mismo los escriba o se vean en la foto.
      </p>
      <p>
        Según sus condiciones, Anthropic no entrena sus modelos con estos datos y los borra en un
        plazo de 30 días, salvo que deba conservarlos más tiempo por ley o para investigar un uso
        indebido. La inteligencia artificial puede equivocarse: no sustituye a un profesor.
      </p>

      <h2>Quién puede ver los datos</h2>
      <ul>
        <li>
          <strong>El club:</strong> las personas que administran la academia ven las cuentas y los
          resultados de sus alumnos, para ayudarles y entregar los premios.
        </li>
        <li>
          <strong>Otros alumnos de la academia:</strong> en la clasificación semanal ven el nombre,
          la imagen de perfil y los puntos. No ven notas, ejercicios ni preguntas.
        </li>
        <li>
          <strong>Quien tenga el código de un certificado:</strong> ve que es auténtico, de qué curso
          es, la fecha y la nota, pero no el nombre del alumno.
        </li>
        <li>
          <strong>Quienes desarrollan y mantienen la aplicación</strong> por encargo del club, solo
          cuando hace falta para que funcione.
        </li>
      </ul>
      <p>También los tratan por nuestra cuenta estos proveedores:</p>
      <ul>
        <li>
          <strong>Render y Neon:</strong> servidor y base de datos, alojados en Fráncfort
          (Alemania).
        </li>
        <li>
          <strong>Vercel:</strong> publica la página web.
        </li>
        <li>
          <strong>Resend:</strong> envía los correos.
        </li>
        <li>
          <strong>GitHub:</strong> ejecuta el envío del resumen semanal.
        </li>
        <li>
          <strong>Anthropic:</strong> la inteligencia artificial.
        </li>
        <li>
          <strong>Amazon Web Services:</strong> almacena los vídeos propios de los cursos.
        </li>
      </ul>
      <p>
        Además, tu navegador se conecta a Google para cargar los tipos de letra y los vídeos de
        YouTube, y a la web del club para el logotipo. Al hacerlo reciben tu dirección IP. Más
        detalles en <Link to="/cookies">Cookies</Link>.
      </p>
      <p>
        Varios de estos proveedores son empresas de Estados Unidos, así que puede haber datos que
        se traten fuera de la Unión Europea. En ese caso el envío debe ampararse en el Marco de
        Privacidad de Datos UE-EE. UU. o en las cláusulas contractuales tipo de la Comisión
        Europea. Puedes pedirnos información sobre estas garantías.
      </p>
      <p>No cedemos datos a nadie más, salvo que nos obligue la ley.</p>

      <h2>Cuánto tiempo los guardamos</h2>
      <ul>
        <li>
          <strong>La cuenta y el progreso:</strong> mientras la cuenta esté abierta. Al darla de
          baja se borran sus datos, incluidos los certificados.
        </li>
        <li>
          <strong>Las fotos de «Dudas»:</strong> solo mientras estén entre los últimos mensajes de
          la conversación. Al seguir preguntando, las antiguas se borran.
        </li>
        <li>
          <strong>Las preguntas de «Dudas»:</strong> hasta que el alumno borre su historial, cosa
          que puede hacer desde la propia página, o se cierre la cuenta.
        </li>
        <li>
          <strong>El email de la familia:</strong> hasta que se dé de baja al último de sus hijos.
        </li>
      </ul>
      <p>
        Las copias de seguridad de los proveedores pueden conservar datos borrados durante un tiempo
        limitado.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedirnos acceder a los datos, corregirlos, borrarlos, limitar su uso, oponerte a él o
        recibir una copia para llevártela a otro servicio. También puedes retirar el consentimiento
        cuando quieras; no afecta a lo hecho hasta entonces, pero sin él tendremos que cerrar la
        cuenta.
      </p>
      <p>
        Escribe a <LegalEmail /> desde el email con el que registraste al alumno. Los alumnos de 14
        años o más pueden pedirlo ellos mismos. Contestaremos en el plazo de un mes. Si no quedas
        conforme, puedes reclamar ante la{' '}
        <a href="https://www.aepd.es" target="_blank" rel="noreferrer">
          Agencia Española de Protección de Datos
        </a>
        .
      </p>

      <h2>Cambios en esta política</h2>
      <p>
        Si cambia algo importante, como un proveedor nuevo que reciba datos de los alumnos,
        avisaremos a las familias por email antes de aplicarlo.
      </p>
    </LegalLayout>
  );
}
