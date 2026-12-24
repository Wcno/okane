# Code and product language

Okane serves a Spanish-speaking public. Product copy, accessibility text,
validation messages and presentation labels are written in Spanish and
translated to English for who chooses it. Source code,
identifiers, source filenames, comments and test descriptions use English.
Developer tooling and new commit messages also use English. Existing Git
history is preserved.

## Texts of the interface

Everything a person reads or hears goes through `t` (`webapp/frontend/src/i18n/t.ts`),
which takes the Spanish text and answers it in the language of the device:

```ts
t('Mostrando {shown} de {total} líneas.', { shown, total })
```

- Write whole sentences with `{values}`; pieces joined by code rarely fit another
  grammar. `tx` is `t` for a sentence with elements inside.
- Write the text in place, not in a variable, and add its English to `en.ts`.
  `texts.test.ts` fails when one is missing or left over, or when Spanish is
  written outside `t`.
- When one Spanish text needs two translations, tell them apart after a bar, which
  is never shown: `t('Gastos|tipo de Cuenta')`.
- The servers write Spanish only. The translation of what they answer to a form is
  in `enServer.ts`.
- Labels are read once, when the page loads; changing the language loads it again.
- Do not compare a value with a label, nor send a label to the server.

## Domain vocabulary

The Spanish [domain glossary](../GLOSSARY.md) defines product meaning. The
following names express the same concepts in code; they are not replacement
labels for the public interface.

| Spanish domain term | English code term |
|---|---|
| Usuario | User |
| Cuenta | Account |
| Cuenta de gastos | SpendingAccount / account type `spending` |
| Cuenta de ahorro | SavingsAccount / account type `savings` |
| Cuenta de inversión | InvestmentAccount / account type `investment` |
| Cuenta archivada | ArchivedAccount |
| Saldo | Balance |
| Saldo inicial | OpeningBalance |
| Movimiento | Movement |
| Ingreso | Income |
| Fuente de ingreso | IncomeSource |
| Gasto | Expense |
| Movimiento con Cuenta | record |
| Transferencia | Transfer |
| Estado de cuenta | AccountStatement |
| Proyección | Projection |
| Vista de Movimientos | Movements (screen), movements (route and API) |
| Ocurrencia de pago | RecurringPaymentOccurrence |
| Categoría | Category |
| Presupuesto | Budget |
| Pago recurrente | RecurringPayment |
| Comprometido | CommittedAmount |
| Restante | RemainingBudget |
| Disponible | AvailableFunds |
| Activo | Asset |
| Transacción de inversión | InvestmentTransaction |
| Dividendo | Dividend |
| Comisión | Commission |
| Posición | Position |
| Precio de referencia | ReferencePrice |
| Aporte / Aporte neto | Contribution / NetContribution |
| Rendimiento | InvestmentReturn |
| Patrimonio | NetWorth |
| Panel | Dashboard |
| Ahorro neto | NetSavings |

Use TypeScript camelCase for values and PascalCase for types and components;
future Python code follows snake_case. API field names use English. Preserve
the routes and endpoints in `matrices.md`; those already use English.

Spanish strings in the existing demo data are localized labels, not internal
identifiers. For example, the internal type `spending` is displayed as `Gastos`.
Changing a code name must preserve its rendered Spanish text and calculations.
