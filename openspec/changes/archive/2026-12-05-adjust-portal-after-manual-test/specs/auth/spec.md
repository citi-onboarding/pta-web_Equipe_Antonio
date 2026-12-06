## MODIFIED Requirements

### Requirement: The sign-in page is public and outside the portal layout

The portal SHALL provide a sign-in page at `/entrar` that is reachable without a session and that does not display the portal menu, header, or `Sair` control. Following the prototype, the page SHALL show the heading `Entrar no portal` and the instruction `Use o e-mail e a senha da DistriLux.`, and SHALL contain an `E-mail` field, a `Senha` field whose value is masked, a password visibility toggle, and an `Entrar` button, each with an accessible name, in that keyboard order. The toggle SHALL be a button that never submits the form, named `Mostrar senha` while the password is masked and `Ocultar senha` while it is shown, and SHALL expose its pressed state. Pressing Enter in either field SHALL submit the form. The `Entrar` button SHALL stand out from the fields as the page's primary action, filled with the foreground color, in light and dark color schemes. Above the heading, the page SHALL show the DistriLux logo with its tagline as a single image named `DistriLux, materiais elétricos`: the light-surface version in the light color scheme and the dark-surface version in the dark one, at least 120 px wide, with its proportion kept and no added effect. If the page fails to render, the portal SHALL show its own error page in Brazilian Portuguese instead of the router's default screen.

#### Scenario: The sign-in page shows the DistriLux logo

- **WHEN** the sign-in page is shown in the light or the dark color scheme at 390 px
- **THEN** one image named `DistriLux, materiais elétricos` appears above `Entrar no portal`, in the version for that scheme, at least 120 px wide and in the logo's own proportion.

#### Scenario: The sign-in page fails to render

- **WHEN** rendering `/entrar` throws an error
- **THEN** the portal shows the heading `Não foi possível abrir esta página`, the text `Tente novamente em instantes.` without technical details, and a `Voltar ao início` link that reloads the portal from `/`.

#### Scenario: A visitor opens the sign-in page

- **WHEN** a visitor without a session opens `/entrar`
- **THEN** the page shows the heading `Entrar no portal`, the instruction `Use o e-mail e a senha da DistriLux.`, the `E-mail` field, the masked `Senha` field, the `Mostrar senha` toggle, and the `Entrar` button, and the portal menu and `Sair` control are absent.

#### Scenario: A visitor shows and hides the password

- **WHEN** a visitor types a password and activates `Mostrar senha` with the pointer or the keyboard
- **THEN** the `Senha` field shows the typed text, the toggle is named `Ocultar senha` and is pressed, and no sign-in request is sent
- **AND** activating `Ocultar senha` masks the field again and the toggle returns to `Mostrar senha`, not pressed.

#### Scenario: A visitor signs in with the keyboard only

- **WHEN** a visitor tabs from `E-mail` to `Senha` to `Mostrar senha` to `Entrar`, typing valid credentials, and presses Enter in the `Senha` field
- **THEN** the sign-in request is sent once with the typed e-mail and password.

#### Scenario: Enter in the e-mail field submits the form

- **WHEN** a visitor types valid credentials and presses Enter while the `E-mail` field has focus
- **THEN** the sign-in request is sent once.

#### Scenario: The sign-in page opens directly and after a reload

- **WHEN** a visitor types `/entrar` in the address bar of the deployed portal, or reloads it
- **THEN** the sign-in page opens instead of a server error or not-found page.

#### Scenario: The primary action stands out from the fields

- **WHEN** the sign-in page is shown in the light or the dark color scheme
- **THEN** the `Entrar` button background has the page foreground color and differs from the background of the `E-mail` and `Senha` fields.

#### Scenario: The sign-in page fits a phone screen

- **WHEN** the sign-in page is opened at a viewport width of 390 px
- **THEN** every field and the `Entrar` button are visible without horizontal scrolling, the keyboard focus is visible on each control, and an automated accessibility check reports no WCAG 2.1 A or AA violations.

#### Scenario: The sign-in page at 200% zoom

- **WHEN** the sign-in page is shown at 200% browser zoom on a 1280 px wide window
- **THEN** every field, the `Entrar` button, and any message remain visible and usable without horizontal scrolling.

### Requirement: Sign-in errors are distinguished without revealing accounts

When sign-in fails, the portal SHALL stay on `/entrar`, keep no token (neither one from the failed attempt nor an earlier one the tab still held), keep the typed e-mail, keep the typed password masked in its field until the visitor changes it, announce one message to assistive technology, and move keyboard focus to that message:

| Situation                                                                                                              | Message                                                        |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| The API answers 401 (unknown e-mail or wrong password)                                                                 | `E-mail ou senha incorretos`                                   |
| The API answers 429 (too many attempts)                                                                                | `Muitas tentativas. Tente novamente em alguns minutos.`        |
| The API answers 400 or any 5xx, the request times out or cannot reach the API, or the response is outside the contract | `Não foi possível entrar agora. Tente novamente em instantes.` |

The message SHALL NOT include the API's raw error text, a status code, or technical details.

#### Scenario: Sign-in states fit a phone screen

- **WHEN** at a viewport width of 390 px the visitor submits and the answer is pending, then fails with 401, and then succeeds
- **THEN** `Entrando…`, the error message, and the role's landing page each appear without horizontal scrolling, and the error state reports no WCAG 2.1 A or AA violations.

#### Scenario: Technical details of a failure are never shown

- **WHEN** a sign-in fails and the API body carries a `detail`, a `requestId`, or an error stack
- **THEN** the page shows only the message of the table above and none of those values.

#### Scenario: Wrong password and unknown e-mail look the same

- **WHEN** a visitor signs in with a wrong password, and later with an e-mail that has no account
- **THEN** both attempts show `E-mail ou senha incorretos`, the `E-mail` field keeps its value, the `Senha` field keeps the typed password masked, and keyboard focus moves to the message.

#### Scenario: The visitor corrects the kept password

- **WHEN** a sign-in failed with 401 after the visitor had shown the password
- **THEN** the `Senha` field still holds the typed password, masked, the toggle reads `Mostrar senha`, and the visitor can edit or erase it and submit again.

#### Scenario: Too many attempts

- **WHEN** the API answers 429 to a sign-in
- **THEN** the page shows `Muitas tentativas. Tente novamente em alguns minutos.` and not the wrong-credentials message.

#### Scenario: The API is unavailable

- **WHEN** the sign-in request fails with a 503, a network error, or a timeout
- **THEN** the page shows `Não foi possível entrar agora. Tente novamente em instantes.` and the visitor can submit again.

#### Scenario: The browser is offline

- **WHEN** a visitor submits valid credentials while the browser is offline, and the connection comes back afterwards
- **THEN** the page shows `Não foi possível entrar agora. Tente novamente em instantes.` right away instead of staying on `Entrando…`, and no sign-in request is sent by itself when the connection returns.

### Requirement: The password never leaves the form

The password SHALL be sent only in the body of the sign-in request. It SHALL NOT appear in an address, in browser storage, in the browser console, or as visible page text after a failed attempt: the field that keeps it SHALL be masked again after every attempt.

#### Scenario: The password is not exposed

- **WHEN** a visitor submits a password, with or without showing it first, and the sign-in fails with 401 or succeeds
- **THEN** the address contains neither the password nor a `password` parameter, the browser console and storage hold no text containing the password, and after the failure the `Senha` field is masked and the password is not page text.
