# Central del clan · 3.6

El módulo social de Inicio funciona de forma independiente de la consulta de PUBG. La foto conserva el expediente. El botón inferior permite elegir una reacción. El botón Central abre la bandeja y la actividad. Los visitantes sin sesión no generan visitas de clan.

## Acceso

Entrega en privado una invitación por gamertag. La primera vez se escribe el código y se elige un PIN exclusivo del clan. Las siguientes veces basta con el PIN. Tras cinco errores se bloquean los intentos durante 15 minutos. Cada jugador puede mantener cuatro sesiones de hasta 30 días. En un equipo compartido usa Salir.

El navegador guarda el identificador de sesión. El servicio guarda verificadores, actividad reciente, las últimas 30 reacciones recibidas y el estado de lectura. Los otros integrantes ven el último acceso y el total de visitas de los últimos siete días. El dueño del proyecto administra los datos. No uses este PIN para otras cuentas.

La página visible consulta cada minuto. Una ausencia de media hora inicia otra visita. Una reacción por destinatario y minuto, cinco segundos entre envíos y 20 por hora.

## Mantenimiento

El proyecto independiente de Apps Script usa propiedades del script. No requiere hoja, clave de PUBG ni activadores. No añadas social.gs al proyecto de estadísticas.

La copia en Git tiene invites vacío a propósito. Para desplegar otra versión conserva los verificadores del editor privado. Para un alta nueva genera un código aleatorio de 16 bytes expresado en hexadecimal, calcula el SHA-256 del texto del código y coloca solo el resultado hexadecimal en invites, bajo el gamertag exacto. Actualiza la implementación existente. Nunca subas los códigos a Git.

Si se pierde el PIN, el administrador debe rotar primero el verificador del jugador, actualizar la implementación y restablecer su acceso en las propiedades de ese proyecto. Eliminar la propiedad completa también borraría su actividad y bandeja. Para conservarlas, retira únicamente secret, pin, sessions, fails y until del JSON y vuelve a inicializar sessions como arreglo vacío. El jugador podrá activar el acceso con la invitación nueva.

El enlace de la aplicación web va en js/social.js. Para verificar cambios ejecuta node --test tests/*.test.mjs. Las pruebas sociales usan almacenamiento simulado.
