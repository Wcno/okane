# Registrar Gastos desde Claude

Con este conector le dices a Claude «Gasté $4.50 en café con Banco General»
desde el teléfono o la web y el Gasto queda en Okane. Claude llama a
`https://okane.page/mcp` desde sus propios servidores, así que tu computadora
puede estar apagada.

## Conectarlo

1. En Okane abre **Configuración > Integraciones** y crea un token llamado
   `Claude` con los permisos **Leer datos financieros** y **Crear Movimientos**.
   Cópialo: se muestra una sola vez. Úsalo solo para este conector, así puedes
   revocarlo sin afectar otros scripts.
2. En la web de Claude abre [Conectores](https://claude.ai/customize/connectors)
   y elige **Add > Add custom connector**.
3. Escribe la dirección `https://okane.page/mcp` y continúa.
4. En **Sign-in method** elige **API key**, pega el token y en **Send as** elige
   **Authorization: Bearer**. Si el formulario muestra **Request headers**, elige
   `authorization` y escribe `Bearer ` seguido del token.
5. Agrega el conector y actívalo en la conversación.

Pega el token solo en ese formulario, nunca en el chat. Los nombres de los
botones pueden cambiar; la
[ayuda de Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
tiene los actuales.

## Qué hace

| Herramienta | Permiso | Resultado |
|---|---|---|
| `prepare_expense` | Leer datos financieros | Cuentas y Categorías que admiten un Gasto, fecha de hoy y un `operation_id` nuevo |
| `create_expense` | Crear Movimientos | Registra el Gasto; repetirlo con el mismo `operation_id` no lo duplica |

Claude puede pedirte confirmación antes de cada registro. Los Gastos se
corrigen y eliminan en la aplicación. Un Gasto registrado así no confirma un
Pago recurrente pendiente.

## Si falla

- **No conecta o responde 401:** el token está mal copiado o revocado. Cambiar
  la contraseña revoca todos los tokens. Crea otro y vuelve a agregar el
  conector. Tras cinco intentos con un token inválido, los siguientes responden
  429 durante 15 minutos; un token válido funciona de inmediato.
- **Falta un permiso:** crea un token con los dos permisos.
- **No aparece una Cuenta:** las archivadas y las de inversión no admiten Gastos.
