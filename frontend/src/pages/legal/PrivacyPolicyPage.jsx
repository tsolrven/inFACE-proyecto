import LegalDocument, { Seccion } from '@/shared/components/LegalDocument';
import { RESPONSABLE } from '@/shared/legal/terminos';
import CorreosContacto from '@/shared/legal/CorreosContacto';

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument titulo='Política de Privacidad'>
      <Seccion titulo='1. Responsables del tratamiento'>
        <p>
          {RESPONSABLE.nombres}, estudiantes de la Universidad del Bío-Bío, en
          el marco de su proyecto de título. Contacto: <CorreosContacto />.
        </p>
      </Seccion>
      <Seccion titulo='2. Qué datos tratamos'>
        <ul className='list-disc space-y-1 pl-5'>
          <li>
            Cuenta: correo institucional, contraseña (almacenada cifrada) y
            nombre de usuario.
          </li>
          <li>
            Perfil: nombre derivado de tu correo, carrera, campus y etiquetas de
            interés.
          </li>
          <li>
            Actividad: apuntes, comentarios, votos, proyectos, postulaciones,
            favoritos y descartes, y reportes.
          </li>
          <li>
            Moderación: los reportes que hagas o recibas (motivo y, si lo
            escribes, un detalle libre), los mensajes de cierre, las sanciones
            aplicadas a una cuenta (tipo, duración y motivo escrito por el
            moderador), una copia del contenido reportado o eliminado por
            moderación y los correos que te enviamos por estos motivos.
          </li>
          <li>
            Recomendaciones: qué proyectos te mostramos, con qué algoritmo y qué
            hiciste con ellos.
          </li>
          <li>
            Técnicos: una cookie de sesión estrictamente necesaria (httpOnly) y
            registros de seguridad.
          </li>
        </ul>
        <p>No usamos cookies de publicidad ni de seguimiento de terceros.</p>
      </Seccion>
      <Seccion titulo='3. Para qué los usamos y con qué base'>
        <p>
          Tratamos tus datos con tu consentimiento al registrarte y aceptar
          estos documentos, y porque son necesarios para entregarte el servicio.
          La investigación de la tesis se basa en un consentimiento aparte, que
          puedes dar o negar.
        </p>
        <ul className='list-disc space-y-1 pl-5'>
          <li>
            Prestar el servicio y mantener la seguridad y moderación de la
            comunidad.
          </li>
          <li>
            Recomendarte proyectos y personas afines (perfilado automatizado
            basado en tus etiquetas y en cómo interactúas con los proyectos:
            votos, guardados, descartes, comentarios y postulaciones, mediante
            agrupamiento K-Means). No se toman decisiones con efectos jurídicos
            sobre ti.
          </li>
          <li>
            Solo si lo aceptas de forma separada: evaluar la efectividad de los
            algoritmos para la tesis. Los datos se analizan seudonimizados y se
            publican de forma agregada.
          </li>
        </ul>
      </Seccion>
      <Seccion titulo='4. Con quién los compartimos'>
        <p>
          Tu nombre de usuario, carrera y contenido publicado son visibles para
          otros usuarios de la plataforma. No vendemos ni cedemos tus datos a
          terceros.
        </p>
      </Seccion>
      <Seccion titulo='5. Cuánto tiempo los conservamos'>
        <p>
          Mientras tu cuenta esté activa. Al terminar el período de pruebas o
          cuando solicites eliminar tu cuenta, tu correo, tu nombre y tu perfil
          se eliminan o anonimizan en un plazo de 30 días, y tu nombre de
          usuario pasa a ser un identificador genérico.
        </p>
        <p>
          Los registros de moderación se conservan después, asociados a esa
          cuenta ya anonimizada (seudonimización), mientras sean necesarios para
          la seguridad y moderación de la comunidad:
        </p>
        <ul className='list-disc space-y-1 pl-5'>
          <li>
            Reportes: motivo, detalle, mensaje de cierre y una copia del
            contenido tal como estaba al ser reportado: su texto, sus datos (por
            ejemplo, hashtags, enlaces o precio) y sus archivos. La copia se
            guarda aunque después lo edites o elimines. Sus archivos se borran
            30 días después de cerrarse el último reporte, salvo que sigan
            publicados; el resto se conserva como registro.
          </li>
          <li>
            Sanciones: tipo, duración, fechas y el motivo escrito por el
            moderador, incluido el de una eventual revocación.
          </li>
          <li>
            Historial de administración: qué decisión de moderación o de cargos
            se tomó, quién la tomó, cuándo y por qué motivo, y una copia del
            texto y los datos del contenido eliminado por moderación, sin sus
            archivos, aunque no haya sido reportado.
          </li>
          <li>
            Estas copias y textos pueden incluir información que te identifique,
            si tú u otra persona la escribió en ellos. Solo los consulta el
            equipo de moderación.
          </li>
        </ul>
      </Seccion>
      <Seccion titulo='6. Tus derechos'>
        <p>
          Puedes solicitar acceso, rectificación, supresión, oposición,
          portabilidad y bloqueo de tus datos, y retirar tu consentimiento en
          cualquier momento (por ejemplo, el de investigación) sin que afecte tu
          uso de la plataforma. También puedes oponerte al perfilado que usamos
          para recomendarte proyectos y personas, y pedir que no se use contigo.
        </p>
        <p>
          Para ejercer estos derechos escríbenos a <CorreosContacto />.
          Responderemos dentro de 30 días. Si no quedas conforme, puedes
          reclamar ante la Agencia de Protección de Datos Personales.
        </p>
      </Seccion>
      <Seccion titulo='7. Dónde se almacenan'>
        <p>
          Los datos se guardan en el servidor de la plataforma, que usa el
          equipo de este proyecto. No los enviamos a otros países ni a
          empresas externas de publicidad o análisis.
        </p>
      </Seccion>
      <Seccion titulo='8. Seguridad'>
        <p>
          Contraseñas cifradas, sesiones con tokens de corta duración y acceso
          restringido a la base de datos. Ningún sistema es infalible; si ocurre
          una brecha que te afecte, te informaremos.
        </p>
      </Seccion>
    </LegalDocument>
  );
}