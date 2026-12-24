/**
 * What webapp and api-service answer to a rejected form, by their Spanish message. The
 * servers write only Spanish, so the interface is the one that translates; a message that is
 * not here is shown as it came. A `{value}` stands for what the server filled in.
 */
export const serverMessages: Record<string, string> = {
  // Shared by every record
  'La fecha no puede ser futura. Elige hoy o un día anterior.': 'The date cannot be in the future. Choose today or an earlier day.',
  'La fecha no puede ser anterior al 1 ene 2000.': 'The date cannot be before Jan 1, 2000.',
  'La fecha no puede ser anterior al inicio del registro de la Cuenta ({date}).': 'The date cannot be before the start of the records of the account ({date}).',
  'La fecha no puede ser anterior al inicio del registro de la Cuenta {name} ({date}).': 'The date cannot be before the start of the records of the account {name} ({date}).',
  'La descripción debe ser texto.': 'The description must be text.',
  'La descripción admite hasta {max} caracteres.': 'The description can have up to {max} characters.',
  'Escribe un monto mayor que cero, con dos decimales como máximo. Ejemplo: {example}': 'Enter an amount greater than zero, with at most two decimals. Example: {example}',
  'El monto es demasiado grande. El máximo es {max}.': 'The amount is too large. The maximum is {max}.',
  'Esta Cuenta está archivada y no admite registros nuevos. Elige otra.': 'This account is archived and takes no new records. Choose another one.',
  'Esta Categoría está archivada y no admite registros nuevos. Elige otra.': 'This category is archived and takes no new records. Choose another one.',
  'Quita los caracteres que no se pueden guardar y vuelve a intentarlo.': 'Remove the characters that cannot be saved and try again.',
  'Debe ser un número entero mayor que cero.': 'It must be a whole number greater than zero.',
  'El máximo es {max}.': 'The maximum is {max}.',
  'La última página es la {page}.': 'The last page is {page}.',

  // Users, tokens and preferences
  'No pudimos leer los datos enviados. Recarga la página e inténtalo de nuevo.': 'We could not read the data sent. Reload the page and try again.',
  'No pudimos leer tus preferencias. Recarga la página e inténtalo de nuevo.': 'We could not read your preferences. Reload the page and try again.',
  'No pudimos confirmar que el envío venga de esta página. Recarga la página e inténtalo de nuevo.': 'We could not confirm that this was sent from this page. Reload the page and try again.',
  'Escribe un correo válido, por ejemplo ana@ejemplo.com.': 'Enter a valid email, for example ana@ejemplo.com.',
  'Ya existe un usuario con este correo. Inicia sesión o regístrate con otro correo.': 'There is already a user with this email. Sign in, or sign up with another email.',
  'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.': 'The email or the password does not match. Check them and try again.',
  'Hubo demasiados intentos fallidos. Por seguridad, espera hasta 15 minutos y vuelve a intentarlo.': 'There were too many failed attempts. For security, wait up to 15 minutes and try again.',
  'Hubo demasiadas solicitudes seguidas. Por seguridad, espera hasta 15 minutos y vuelve a intentarlo.': 'There were too many requests in a row. For security, wait up to 15 minutes and try again.',
  'La contraseña no coincide. Revísala e inténtalo de nuevo.': 'The password does not match. Check it and try again.',
  'La contraseña actual no coincide. Revísala e inténtalo de nuevo.': 'The current password does not match. Check it and try again.',
  'La contraseña es demasiado similar a la de {field}.': 'The password is too similar to your {field}.',
  'La contraseña es demasiado corta. Debe contener por lo menos {min} caracteres.': 'The password is too short. It must have at least {min} characters.',
  'Esta contraseña es demasiado común.': 'This password is too common.',
  'Esta contraseña es completamente numérica.': 'This password is made only of numbers.',
  'Este enlace ya no sirve: se usó o caducó. Pide uno nuevo para restablecer tu contraseña.': 'This link no longer works: it was used or it expired. Ask for a new one to reset your password.',
  'Escribe un nombre para reconocer este token, por ejemplo Google Sheets.': 'Enter a name to recognize this token, for example Google Sheets.',
  'El nombre tiene caracteres que no se pueden guardar. Escríbelo de nuevo.': 'The name has characters that cannot be saved. Enter it again.',
  'El nombre admite hasta {max} caracteres.': 'The name can have up to {max} characters.',
  'El nombre puede tener hasta {max} caracteres.': 'The name can have up to {max} characters.',
  'Elige al menos un permiso para el token.': 'Choose at least one permission for the token.',
  'Elige los permisos de la lista.': 'Choose the permissions from the list.',
  'Elige un período de la lista.': 'Choose a period from the list.',
  'Elige agrupar por fecha o por tipo.': 'Choose to group by date or by type.',
  'Elige secciones del Panel de la lista.': 'Choose sections of the dashboard from the list.',
  'Escribe una fecha válida, por ejemplo 2026-11-01.': 'Enter a valid date, for example 2026-11-01.',
  'Escribe desde cuándo, hasta cuándo, o ambas fechas.': 'Enter a start date, an end date, or both.',
  'Elige una de tus Cuentas.': 'Choose one of your accounts.',

  // Accounts and movements
  'Elige un tipo de movimiento de la lista.': 'Choose a type of movement from the list.',
  'Elige una Cuenta de la lista.': 'Choose an account from the list.',
  'Escribe el primer día del período, por ejemplo 2026-11-01.': 'Enter the first day of the period, for example 2026-11-01.',
  'Escribe el último día del período, por ejemplo 2026-11-30.': 'Enter the last day of the period, for example 2026-11-30.',
  'El período no puede terminar antes de empezar.': 'The period cannot end before it starts.',
  'Elige una Fuente de ingreso de la lista.': 'Choose an income source from the list.',
  'La Fuente de ingreso solo filtra Ingresos. Elige el tipo Ingreso.': 'The income source only filters income. Choose the type Income.',
  'Escribe el nombre de la Cuenta, por ejemplo Cuenta corriente.': 'Enter the name of the account, for example Checking account.',
  'Elige el tipo de Cuenta: gastos, ahorro o inversión.': 'Choose the type of account: spending, savings or investment.',
  'Escribe el Saldo inicial con dos decimales como máximo, por ejemplo 1250.00 o -312.45.': 'Enter the opening balance with at most two decimals, for example 1250.00 or -312.45.',
  'El Saldo inicial es demasiado grande. El máximo es {max}.': 'The opening balance is too large. The maximum is {max}.',
  'Escribe la fecha de inicio del registro, por ejemplo 2026-11-01.': 'Enter the start date of the records, for example 2026-11-01.',
  'La fecha de inicio no puede ser futura. Elige hoy o un día anterior.': 'The start date cannot be in the future. Choose today or an earlier day.',
  'La tasa anual debe ser cero o mayor, con hasta seis decimales como razón.': 'The yearly rate must be zero or more, with up to six decimals as a ratio.',
  'Solo una Cuenta de ahorro lleva tasa de interés anual.': 'Only a savings account has a yearly interest rate.',
  'El tipo no se puede cambiar después de crear la Cuenta.': 'The type cannot be changed after the account is created.',
  'El Saldo inicial no se puede cambiar después de crear la Cuenta.': 'The opening balance cannot be changed after the account is created.',
  'La fecha de inicio no se puede cambiar después de crear la Cuenta.': 'The start date cannot be changed after the account is created.',
  'El Saldo no se edita: se calcula a partir del Saldo inicial y de lo registrado. Para corregirlo, registra o corrige un movimiento.': 'The balance is not edited: it is calculated from the opening balance and what is recorded. To correct it, record or correct a movement.',
  'Mueve o elimina los pagos recurrentes de esta Cuenta antes de archivarla.': 'Move or delete the recurring payments of this account before archiving it.',
  'Confirma o cancela los pagos recurrentes pendientes de esta Cuenta antes de archivarla.': 'Confirm or cancel the pending recurring payments of this account before archiving it.',

  // Budgets and categories
  'Escribe un presupuesto mayor que cero, con dos decimales como máximo. Ejemplo: 300.00': 'Enter a budget greater than zero, with at most two decimals. Example: 300.00',
  'El presupuesto es demasiado grande. El máximo es {max}.': 'The budget is too large. The maximum is {max}.',
  'Elige la Categoría del presupuesto.': 'Choose the category of the budget.',
  'Elige el mes del presupuesto, por ejemplo 2026-11.': 'Choose the month of the budget, for example 2026-11.',
  'Esta Categoría ya tiene un presupuesto en ese mes. Edita el existente.': 'This category already has a budget in that month. Edit the existing one.',
  'Escribe el nombre de la Categoría.': 'Enter the name of the category.',
  'Ya tienes una Categoría con ese nombre. Elige otro.': 'You already have a category with that name. Choose another one.',
  'Elige uno de los iconos de la lista.': 'Choose one of the icons from the list.',
  'Mueve o elimina los pagos recurrentes de esta Categoría antes de archivarla.': 'Move or delete the recurring payments of this category before archiving it.',
  'Confirma o cancela los pagos recurrentes pendientes de esta Categoría antes de archivarla.': 'Confirm or cancel the pending recurring payments of this category before archiving it.',
  'Elige un mes válido hasta el actual.': 'Choose a valid month, up to the current one.',

  // Expenses, incomes and transfers
  'Elige la Categoría del gasto.': 'Choose the category of the expense.',
  'Elige la Cuenta de la que salió el dinero.': 'Choose the account the money came from.',
  'Una Cuenta de inversión no admite Gastos. Elige una Cuenta de gastos o de ahorro.': 'An investment account takes no expenses. Choose a spending or savings account.',
  'Escribe la fecha del gasto, por ejemplo 2026-11-16.': 'Enter the date of the expense, for example 2026-11-16.',
  'Escribe el nombre de la Fuente de ingreso.': 'Enter the name of the income source.',
  'Ya tienes una Fuente de ingreso con ese nombre. Elige otro.': 'You already have an income source with that name. Choose another one.',
  'Elige un mes, por ejemplo 2026-11.': 'Choose a month, for example 2026-11.',
  'Elige la Cuenta a la que entró el dinero.': 'Choose the account the money went into.',
  'Una Cuenta de inversión no admite Ingresos. Elige una Cuenta de gastos o de ahorro.': 'An investment account takes no income. Choose a spending or savings account.',
  'Escribe la fecha del ingreso, por ejemplo 2026-11-16.': 'Enter the date of the income, for example 2026-11-16.',
  'Elige una Fuente de ingreso de la lista, o ninguna.': 'Choose an income source from the list, or none.',
  'Esta Fuente de ingreso está archivada y no admite Ingresos nuevos. Elige otra.': 'This income source is archived and takes no new income. Choose another one.',
  'Elige la Cuenta de la que sale el dinero.': 'Choose the account the money comes from.',
  'Elige la Cuenta a la que llega el dinero.': 'Choose the account the money goes to.',
  'El origen y el destino deben ser Cuentas distintas.': 'The money must move between two different accounts.',
  'Escribe la fecha de la transferencia, por ejemplo 2026-11-16.': 'Enter the date of the transfer, for example 2026-11-16.',

  // Recurring payments
  'Escribe la fecha de inicio del pago, por ejemplo 2026-12-01.': 'Enter the start date of the payment, for example 2026-12-01.',
  'Elige el día del mes en que vence el pago, de 1 a 31.': 'Choose the day of the month the payment is due, from 1 to 31.',
  'La fecha no puede ser anterior a la entrada de la reserva ({date}).': 'The date cannot be before the reservation started ({date}).',
  'Este pago ya se confirmó con otros datos. Revisa el Gasto registrado.': 'This payment was already confirmed with other data. Check the recorded expense.',
  'Este pago ya se canceló y no se puede confirmar.': 'This payment was already cancelled and cannot be confirmed.',
  'Este pago ya se confirmó y no se puede cancelar.': 'This payment was already confirmed and cannot be cancelled.',

  // Investments
  'No puedes guardar este cambio: la venta del {date} vende {requested} y ese día solo tendrías {held}.': 'You cannot save this change: the sale on {date} sells {requested} and that day you would hold only {held}.',
  'No puedes eliminar esta compra: la venta del {date} vende {requested} y ese día solo tendrías {held}.': 'You cannot delete this purchase: the sale on {date} sells {requested} and that day you would hold only {held}.',
  'No puedes guardar este cambio: el Dividendo del {date} quedaría sin unidades del Activo ese día.': 'You cannot save this change: the dividend on {date} would have no units of the asset that day.',
  'No puedes eliminar esta compra: el Dividendo del {date} quedaría sin unidades del Activo ese día.': 'You cannot delete this purchase: the dividend on {date} would have no units of the asset that day.',
  'No puedes registrar esta venta: dejaría sin unidades al Dividendo del {date}.': 'You cannot record this sale: it would leave the dividend on {date} without units.',
  'No puedes vender {requested} unidades: la Posición tiene {available}.': 'You cannot sell {requested} units: the position has {available}.',
  'No puedes vender {requested} unidades en esa fecha: dejaría ventas posteriores sin unidades. Puedes vender hasta {available}.': 'You cannot sell {requested} units on that date: it would leave later sales without units. You can sell up to {available}.',
  'No tenías unidades de este Activo en esa Cuenta ese día. Elige otra fecha o Cuenta.': 'You held no units of this asset in that account that day. Choose another date or account.',
  'Las criptomonedas no admiten dividendos.': 'Crypto does not pay dividends.',
  'Escribe las unidades mayores que cero, con ocho decimales como máximo. Ejemplo: 0.25': 'Enter units greater than zero, with at most eight decimals. Example: 0.25',
  'Las unidades son demasiado grandes. El máximo es {max}.': 'The units are too large. The maximum is {max}.',
  'Escribe el precio por unidad mayor que cero, con ocho decimales como máximo. Ejemplo: 187.35': 'Enter a price per unit greater than zero, with at most eight decimals. Example: 187.35',
  'El precio por unidad es demasiado grande. El máximo es {max}.': 'The price per unit is too large. The maximum is {max}.',
  'Elige la Cuenta de inversión de la operación.': 'Choose the investment account of the transaction.',
  'Elige el Activo de la operación.': 'Choose the asset of the transaction.',
  'Una compra, venta o Dividendo se registra en una Cuenta de inversión. Elige una.': 'A purchase, a sale or a dividend is recorded in an investment account. Choose one.',
  'Escribe la fecha de la operación, por ejemplo 2026-11-16.': 'Enter the date of the transaction, for example 2026-11-16.',
  'Con estas unidades y este precio el importe es menor que un centavo. Sube las unidades o el precio.': 'With these units and this price the amount is less than one cent. Raise the units or the price.',
  'El importe de la operación es demasiado grande. Revisa las unidades y el precio.': 'The amount of the transaction is too large. Check the units and the price.',
  'Escribe el precio mayor que cero, con ocho decimales como máximo. Ejemplo: 187.35': 'Enter a price greater than zero, with at most eight decimals. Example: 187.35',
  'El precio es demasiado grande. El máximo es {max}.': 'The price is too large. The maximum is {max}.',
  'Escribe la fecha del precio, por ejemplo 2026-11-16.': 'Enter the date of the price, for example 2026-11-16.',
  'La fecha del precio no puede ser futura. Elige hoy o un día anterior.': 'The date of the price cannot be in the future. Choose today or an earlier day.',
  'Este dato no se admite en esta operación.': 'This field is not allowed in this transaction.',
  'Escribe la comisión como un importe de cero o más, con dos decimales como máximo. Ejemplo: 1.50': 'Enter the commission as an amount of zero or more, with at most two decimals. Example: 1.50',
  'La comisión es demasiado grande. El máximo es {max}.': 'The commission is too large. The maximum is {max}.',
  'Escribe el importe del Dividendo mayor que cero, con dos decimales como máximo. Ejemplo: 12.40': 'Enter a dividend amount greater than zero, with at most two decimals. Example: 12.40',
  'El importe del Dividendo es demasiado grande. El máximo es {max}.': 'The dividend amount is too large. The maximum is {max}.',
  'Escribe el símbolo o el nombre del Activo, por ejemplo AAPL.': 'Enter the symbol or the name of the asset, for example AAPL.',
  'La búsqueda admite hasta {max} caracteres.': 'The search can have up to {max} characters.',
  'Escribe la fecha del cierre, por ejemplo 2026-11-16.': 'Enter the date of the close, for example 2026-11-16.',
  'El período no puede empezar después de su cierre.': 'The period cannot start after it ends.',
  'El cierre no puede ser una fecha futura.': 'The end cannot be a future date.',
  'Usa hasta 15 letras, números, puntos, guiones o barras.': 'Use up to 15 letters, numbers, dots, hyphens or slashes.',
  'Selecciona Inversiones o Criptomonedas.': 'Select Investments or Crypto.',
  'Ese símbolo ya existe. Selecciónalo en la búsqueda.': 'That symbol already exists. Select it in the search.',
}

const literally = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const templates = Object.entries(serverMessages)
  .filter(([spanish]) => spanish.includes('{'))
  .map(([spanish, english]) => ({
    names: [...spanish.matchAll(/\{(\w+)\}/g)].map(([, name]) => name),
    pattern: new RegExp(`^${spanish.split(/\{\w+\}/).map(literally).join('(.+?)')}$`),
    english,
  }))

/** The message in English, or undefined when it is not known. */
export function translateServerMessage(message: string): string | undefined {
  if (Object.hasOwn(serverMessages, message)) return serverMessages[message]
  for (const { names, pattern, english } of templates) {
    const found = pattern.exec(message)
    if (found) return english.replace(/\{(\w+)\}/g, (_, name) => found[names.indexOf(name) + 1])
  }
  return undefined
}
