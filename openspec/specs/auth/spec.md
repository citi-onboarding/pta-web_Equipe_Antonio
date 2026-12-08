# auth Specification

## Purpose

Define how a rejected protected request ends the portal session and keeps one user's data away from the next. Sign-in and sign-out requirements are still in changes that are not archived.

## Requirements

### Requirement: Any protected unauthorized response ends the session

A 401 from any protected portal request MUST discard the token, clear all cached query data and replace the current route with `/entrar`, in that order. Repeated termination signals MUST be safe. No mounted view SHALL recreate a protected query after clearing the cache or show customer data from the ended session. A public login 401 MUST retain the existing wrong-password behavior and MUST NOT invoke protected-session termination.

#### Scenario: Customer search or record rejects the session

- **WHEN** a signed-in user viewing results or a record receives 401 from the next customer read
- **THEN** the token is empty, the entire query cache is empty, the tab lands on `/entrar` once using replacement navigation, and no customer data is visible
- **AND** no further customer request occurs in the following 500 ms

#### Scenario: Other protected requests reject the session

- **WHEN** a protected session check or ERP synchronization status request returns 401
- **THEN** the same token removal, whole-cache removal and replacement navigation occur without a surviving or recreated protected query

#### Scenario: Public wrong password remains a login error

- **WHEN** `POST /api/v1/auth/login` returns 401
- **THEN** the existing sign-in error appears without triggering protected-session termination

### Requirement: Logout rejection preserves cross-tab sign-out

Sign-out SHALL announce the departing user's id exactly once to other tabs even if a logout 401 has already removed the cached session. It MUST preserve the existing token-before-cache-before-navigation order and MUST NOT expose token or customer data in its announcement.

#### Scenario: Logout returns unauthorized

- **WHEN** the user selects `Sair` and the protected logout request returns 401
- **THEN** a listener on `distrilux-session` receives exactly one `{ type: "signed-out", userId }` announcement for that user
- **AND** the token and cache are empty and the tab is on `/entrar`

### Requirement: Customer data never survives a user change

The portal MUST discard the previous user's customer cache, search text and rendered data when a session ends, before rendering a subsequent signed-in user's data. Search text left in the tab's history by the previous user MUST NOT be shown or searched for the next user.

#### Scenario: User B signs in after user A leaves

- **WHEN** user A signs out from a customer record and user B signs in in the same tab
- **THEN** no name, figure or search text of A is visible before B's own requests answer
- **AND** A's token is never sent on B's requests

#### Scenario: Back button after a user change

- **WHEN** user A signs out after searching customers and user B signs in in the same tab and goes back to A's customer list entry
- **THEN** no search text of A appears and no request carries it

### Requirement: The sign-in page is public and outside the portal layout

The portal SHALL provide a sign-in page at `/entrar` that is reachable without a session and that does not display the portal menu, header, or `Sair` control. Following the approved prototype, the page SHALL show the DistriLux logo, the level-1 heading `Pedidos, crédito e carteira no mesmo lugar.`, the line `Materiais elétricos com entrega no Nordeste.`, and a form under the level-2 heading `Entrar`, closed by `Portal feito com o CITi` with the CITi logo. The form SHALL contain an `E-mail` field, a `Senha` field whose value is masked, a password visibility toggle, and an `Entrar` button, each with an accessible name, in that keyboard order. The toggle SHALL be a button that never submits the form, named `Mostrar senha` while the password is masked and `Ocultar senha` while it is shown, and SHALL expose its pressed state. Pressing Enter in either field SHALL submit the form. The `Entrar` button SHALL stand out from the fields as the page's primary action, filled with the brand blue. The page SHALL use the dark appearance whatever the color scheme of the system or the theme chosen in the portal. The DistriLux logo SHALL appear as a single image named `DistriLux`, without its tagline, which the line under the heading replaces, in its dark-surface version with the brand's halo, at least 120 px wide and with its proportion kept. A decorative animated scene of the DistriLux truck SHALL be hidden from assistive technology, SHALL offer a pause control after the form in keyboard order, and SHALL stay still, without that control, when reduced motion is requested. On viewports narrower than 64 rem the form SHALL come first and the scene SHALL take the bottom of the single column. If the page fails to render, the portal SHALL show its own error page in Brazilian Portuguese instead of the router's default screen.

#### Scenario: The sign-in page shows the DistriLux logo

- **WHEN** the sign-in page is shown at 390 px in the light or the dark color scheme, with or without a theme chosen in the portal
- **THEN** one image named `DistriLux` appears in the dark-surface version, at least 120 px wide and in the logo's own proportion, on a dark page.

#### Scenario: The sign-in page fails to render

- **WHEN** rendering `/entrar` throws an error
- **THEN** the portal shows the heading `Não foi possível abrir esta página`, the text `Tente novamente em instantes.` without technical details, and a `Voltar ao início` link that reloads the portal from `/`.

#### Scenario: A visitor opens the sign-in page

- **WHEN** a visitor without a session opens `/entrar`
- **THEN** the page shows the heading `Pedidos, crédito e carteira no mesmo lugar.`, the form heading `Entrar`, the `E-mail` field, the masked `Senha` field, the `Mostrar senha` toggle, and the `Entrar` button, and the portal menu and `Sair` control are absent.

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
- **THEN** the `Entrar` button background is the brand blue of the dark appearance and differs from the background of the `E-mail` and `Senha` fields.

#### Scenario: The sign-in page fits a phone screen

- **WHEN** the sign-in page is opened at a viewport width of 390 px
- **THEN** every field and the `Entrar` button are visible without horizontal scrolling, the keyboard focus is visible on each control, and an automated accessibility check reports no WCAG 2.1 A or AA violations.

#### Scenario: The sign-in page at 200% zoom

- **WHEN** the sign-in page is shown at 200% browser zoom on a 1280 px wide window
- **THEN** every field, the `Entrar` button, and any message remain visible and usable without horizontal scrolling.

#### Scenario: The scene can be paused and respects reduced motion

- **WHEN** a visitor opens `/entrar` and presses Tab
- **THEN** the first stop is the `E-mail` field and the control that pauses the scene comes after `Entrar`
- **AND** activating that control stops the scene and offers to resume it
- **AND** with reduced motion requested the scene is still from the start and offers nothing to pause

### Requirement: The form checks required fields before calling the API

The portal SHALL NOT send a sign-in request while the e-mail is empty or not in e-mail format, or while the password is empty. It SHALL show the problem next to the affected field, associate the message with that field, mark each failing field as invalid, and move keyboard focus to the first failing field in the order E-mail, Senha. A field stops being marked invalid once its value is corrected and the form is submitted again. Leading and trailing spaces in the e-mail SHALL be ignored; the password SHALL be sent exactly as typed.

#### Scenario: Both fields are empty

- **WHEN** a visitor activates `Entrar` with both fields empty
- **THEN** no request is sent, `Informe o e-mail.` appears for the `E-mail` field, `Informe a senha.` appears for the `Senha` field, both fields are marked invalid, and keyboard focus moves to the `E-mail` field.

#### Scenario: The e-mail is not in e-mail format

- **WHEN** a visitor submits `fernanda` as the e-mail and any password
- **THEN** no request is sent, `Informe um e-mail válido.` appears for the `E-mail` field, the field is marked invalid, and keyboard focus moves to it.

#### Scenario: Only the password is missing

- **WHEN** a visitor submits a valid e-mail and an empty password
- **THEN** no request is sent, `Informe a senha.` appears for the `Senha` field, only that field is marked invalid, and keyboard focus moves to it.

#### Scenario: The e-mail has surrounding spaces

- **WHEN** a visitor submits the e-mail fernanda@distrilux.com.br typed with two spaces before it and two spaces after it, and a password that itself starts and ends with a space
- **THEN** the request carries the e-mail fernanda@distrilux.com.br without any space and the password exactly as typed, including its spaces.

### Requirement: A successful sign-in opens the role's landing page

When the API accepts the credentials and its response matches the published contract, the portal SHALL keep the session token for the current browser tab and SHALL open the landing page of the returned role: Clientes for SELLER, Painel for MANAGER and FINANCE, Usuários for ADMIN.

#### Scenario: Each role lands on its own page

- **WHEN** a SELLER, MANAGER, FINANCE, or ADMIN user signs in with correct credentials
- **THEN** the portal opens `/clientes`, `/painel`, `/painel`, or `/usuarios` respectively, with that role's menu and the user's e-mail in the menu.

#### Scenario: A response outside the contract is rejected

- **WHEN** the API answers 200 with an empty token, a role outside SELLER, MANAGER, FINANCE, and ADMIN, a missing user field, or a body that is not JSON
- **THEN** the portal stays on `/entrar`, keeps no token, and shows `Não foi possível entrar agora. Tente novamente em instantes.`

### Requirement: Sign-in progress blocks repeated submission

While a sign-in request is pending, the portal SHALL show `Entrando…` on the button, SHALL keep the button unavailable to activation while keeping keyboard focus where it was, and SHALL NOT send a second request.

#### Scenario: A visitor submits twice quickly

- **WHEN** a visitor activates `Entrar` and presses Enter again before the API answers
- **THEN** exactly one sign-in request is sent and the button reads `Entrando…` until the answer arrives.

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

The password SHALL be sent only in the body of the sign-in request. It SHALL NOT appear in an address, in browser storage, in the browser console, or as visible page text after a failed attempt: the field that keeps it SHALL be masked again after every attempt. The `E-mail` and `Senha` fields SHALL turn off spell checking, automatic correction and automatic capitalization, also while the password is shown, so the browser's spelling service and the phone keyboard's dictionary never receive or learn it.

#### Scenario: The password is not exposed

- **WHEN** a visitor submits a password, with or without showing it first, and the sign-in fails with 401 or succeeds
- **THEN** the address contains neither the password nor a `password` parameter, the browser console and storage hold no text containing the password, and after the failure the `Senha` field is masked and the password is not page text.

#### Scenario: A shown password is not checked or corrected

- **WHEN** a visitor types a password and activates `Mostrar senha`
- **THEN** the `Senha` field shows the text with spell checking, automatic correction and automatic capitalization turned off, as before showing it and as in the `E-mail` field

### Requirement: Protected API calls carry the session token

After sign-in, every request to a protected API path SHALL carry `Authorization: Bearer <token>` for the session token of the tab. The sign-in request SHALL NOT carry an `Authorization` header. The token SHALL only be sent to the configured API origin and SHALL NOT appear in an address, page content, the browser console, or an error object the portal creates.

#### Scenario: The current user is requested with the token

- **WHEN** a signed-in page asks the API for the current user
- **THEN** the request to `api/v1/auth/me` on the API origin carries `Authorization: Bearer <token>`.

#### Scenario: Sign-in does not reuse an earlier token

- **WHEN** a tab that still holds a token the API has not confirmed submits the sign-in form
- **THEN** the sign-in request carries no `Authorization` header.

#### Scenario: A sign-in answer outside the contract keeps the token out of the error

- **WHEN** the API answers the sign-in with 200, a token, and a user whose role is outside SELLER, MANAGER, FINANCE, and ADMIN
- **THEN** the contract error keeps the status, the address, and the failing field paths, and no property of it contains the token.

### Requirement: The session is restored for the tab and checked with the API

When a page opens in a tab that holds a session token, the portal SHALL confirm the user with `GET /api/v1/auth/me` before showing an internal page, and SHALL use the returned role for the menu, the landing page, and the no-access page. A token belongs to the browser tab: reloading keeps it, and closing the tab discards it. Once the user is confirmed in the open page, a later re-check of the same session (when the cached answer becomes stale, the connection returns, or cached data is invalidated) SHALL keep the current page and whatever the user typed on it; only a `401` from the re-check ends the session, and any other failure of the re-check keeps the page. When the browser blocks the tab's storage, the portal SHALL treat the tab as holding no token instead of failing, and a successful sign-in whose token the tab cannot keep SHALL leave the visitor on `/entrar` with `Não foi possível entrar agora. Tente novamente em instantes.`

#### Scenario: Reloading keeps the user signed in

- **WHEN** a signed-in MANAGER reloads `/painel`
- **THEN** Painel opens again with the manager menu, without showing the sign-in page.

#### Scenario: The session is being confirmed

- **WHEN** the tab holds a token that has not been confirmed in the open page and `GET /api/v1/auth/me` has not answered yet, on an internal page or on `/entrar`
- **THEN** the portal shows a loading state announced as `Carregando…`, and neither the menu nor the sign-in form appears until the answer arrives.

#### Scenario: A background re-check keeps the open page

- **WHEN** a confirmed user has typed into a field of an internal page and the session is re-checked because cached data was invalidated or the connection returned
- **THEN** while `GET /api/v1/auth/me` is pending, and after it answers with the same user or fails with a 5xx, the page, its menu, and the typed value stay on screen, and neither `Carregando…` nor `Não foi possível conectar ao portal agora.` appears.

#### Scenario: A background re-check rejected by the API

- **WHEN** a confirmed user's session is re-checked and `GET /api/v1/auth/me` answers 401
- **THEN** the portal discards the token and the cached session and opens `/entrar`.

#### Scenario: A rejected token sends the user to sign in

- **WHEN** the tab holds a token and `GET /api/v1/auth/me` answers 401
- **THEN** the portal discards the token and opens `/entrar`.

#### Scenario: The API cannot confirm the session

- **WHEN** the tab holds a token and `GET /api/v1/auth/me` fails with a 5xx, a 429, a network error, a timeout, or a response outside the contract
- **THEN** the portal keeps the token, shows `Não foi possível conectar ao portal agora.` as a level-1 heading inside a region announced to assistive technology as an alert, moves keyboard focus to that heading, offers a `Tentar de novo` button, and a successful retry opens the requested page.

#### Scenario: A different user signs in after a session ends

- **WHEN** the token of one user is rejected and another user signs in on the same tab
- **THEN** the menu shows the new user's e-mail and the destinations of the new user's role, with nothing kept from the previous user.

#### Scenario: The browser blocks site data

- **WHEN** the browser refuses access to the tab's storage and a visitor opens `/` or `/entrar`
- **THEN** the sign-in form appears at `/entrar` and no request is sent to `api/v1/auth/me`; if the visitor then signs in with correct credentials, the page stays on `/entrar`, shows `Não foi possível entrar agora. Tente novamente em instantes.`, and does not show the token.

### Requirement: Internal pages require a session and the sign-in page redirects signed-in users

A visitor without a session token who opens any internal address SHALL be taken to `/entrar` without a call to a protected API path. A user whose session is confirmed and who opens `/entrar` SHALL be taken to their role's landing page. When the tab holds a token that the API rejects, `/entrar` SHALL discard it and show the form; when the API cannot confirm it, `/entrar` SHALL show the form and keep the token until the next sign-in attempt.

#### Scenario: A visitor opens an internal page

- **WHEN** a visitor without a token opens `/painel`
- **THEN** the portal opens `/entrar` and sends no request to `api/v1/auth/me`.

#### Scenario: The sign-in page with a token the API rejects

- **WHEN** a tab holds a token, opens `/entrar`, and `GET /api/v1/auth/me` answers 401
- **THEN** the portal discards the token and shows the sign-in form.

#### Scenario: The sign-in page while the API cannot confirm the token

- **WHEN** a tab holds a token, opens `/entrar`, and `GET /api/v1/auth/me` fails with a 5xx, a 429, a network error, a timeout, or a response outside the contract
- **THEN** the portal shows the sign-in form and keeps the token until the next sign-in attempt; that attempt carries no `Authorization` header, and if it fails the earlier token is discarded too.

#### Scenario: The sign-in page keeps what was typed while the session is checked again

- **WHEN** `/entrar` shows the form because the API could not confirm the token, the visitor has typed an e-mail and a password, and the connection returns so that `GET /api/v1/auth/me` is requested again
- **THEN** while that request is pending and after it fails again, the form stays on screen with the typed e-mail and password, and `Carregando…` does not appear.

#### Scenario: A signed-in user opens the sign-in page

- **WHEN** a signed-in FINANCE user opens `/entrar`
- **THEN** the portal opens `/painel`.

#### Scenario: A seller opens a manager page after signing in

- **WHEN** a signed-in SELLER opens `/contratos`
- **THEN** the portal navigation's no-access page appears with the seller menu and a link to `/clientes`.

### Requirement: Sair ends the session

When a signed-in user selects `Sair`, the portal SHALL ask the API to end the session using the token of the tab, SHALL discard that token, SHALL remove every piece of data the portal had loaded, and SHALL open `/entrar`. The menu and theme preferences of the browser, which hold no loaded data, SHALL stay. The portal SHALL end the session in the browser whatever the API answers: success, a rejected or expired session, an unavailable service, a network failure, or no answer within the request time limit, and also while the browser reports being offline. The portal SHALL wait at most 3 seconds for the answer to the sign-out request. The portal MUST NOT show the token, an error body, or the API's error detail to the user or write them to the console.

#### Scenario: A manager signs out

- **WHEN** a signed-in manager on `/painel` selects `Sair` and the API confirms that the session ended
- **THEN** one sign-out request carrying the session token is sent, the token is no longer kept for the tab, the portal opens `/entrar` showing the form heading `Entrar`, and the menu, the manager's e-mail, and the loaded data are gone.

#### Scenario: The session had already expired

- **WHEN** a signed-in user selects `Sair` and the API answers that the session is no longer valid
- **THEN** the token is discarded, the loaded data is removed, and the portal opens `/entrar`, with no error message shown.

#### Scenario: The service fails or does not answer

- **WHEN** a signed-in user selects `Sair` and the API answers with a server error, the network fails, or the request exceeds the time limit
- **THEN** the token is discarded, the loaded data is removed, and the portal opens `/entrar`, with no error message shown.

#### Scenario: The API does not answer the sign-out

- **WHEN** a signed-in user selects `Sair` and the API does not answer the sign-out request
- **THEN** after at most 3 seconds the token is discarded, the loaded data is removed, and the portal opens `/entrar`, with no error message shown.

#### Scenario: The browser is offline

- **WHEN** a signed-in user selects `Sair` while the browser reports being offline
- **THEN** the sign-out request is still attempted, and the token is discarded, the loaded data is removed, and the portal opens `/entrar` without waiting for the connection to return, with no error message shown.

#### Scenario: The session cannot be confirmed

- **WHEN** the API cannot confirm who the user is because it is unavailable, the portal shows `Não foi possível conectar ao portal agora.` with `Tentar de novo`, and the user selects `Sair` there
- **THEN** one sign-out request carrying the session token is sent, and, even if the API fails to answer it, the token is discarded, the loaded data is removed, and the portal opens `/entrar`.

#### Scenario: Nothing of the previous user is left

- **WHEN** a manager signs out and a seller then signs in on the same tab
- **THEN** the menu shows only the seller's e-mail and only the seller's entries, and no e-mail or data of the manager appears.

#### Scenario: Sign-out never reveals the token

- **WHEN** a user signs out
- **THEN** the token appears neither in the address, nor on the page, nor in the console.

### Requirement: Sair ends the other tabs of the same user

When a signed-in user signs out, the portal SHALL tell the other portal tabs open in the same browser, without sending the token, the e-mail, or any loaded data to them. Every other tab whose confirmed user is the same SHALL end its own session the same way `Sair` does: one sign-out request with its own token, then the token discarded, the loaded data removed, and `/entrar` opened, whatever the API answers. A tab of a different user SHALL keep its session. A tab that leaves because another tab signed out SHALL NOT tell the other tabs again. Tabs in another browser or on another device, and the mobile app, are not affected. When the browser cannot exchange messages between tabs, or the tab that signs out never confirmed its user, the other tabs rely on the check below.

#### Scenario: Another tab of the same user signs out

- **WHEN** a manager has the portal open in two tabs of the same browser and selects `Sair` in one of them
- **THEN** the other tab, without any action from the user, sends one sign-out request with its own token, discards it, removes the loaded data, and opens `/entrar`.

#### Scenario: A duplicated tab leaves with the original

- **WHEN** a tab was duplicated, so both tabs hold the same token, and the user selects `Sair` in one of them
- **THEN** the other tab opens `/entrar` as soon as its own sign-out request ends, within 3 seconds, and no longer shows the page, the menu, or the e-mail, even though its sign-out request is answered as an expired session.

#### Scenario: A tab of another user stays

- **WHEN** a manager signs out in one tab while a seller is signed in on another tab of the same browser
- **THEN** the seller's tab keeps its page, its menu, its token, and its session, and sends no request.

#### Scenario: The message carries nothing private

- **WHEN** a user signs out
- **THEN** the message to the other tabs carries only that the user signed out and the user's identifier, and the tab that left because of it sends no message of its own.

### Requirement: A tab checks its session again when it comes back

When the user returns to a portal tab and the session was last confirmed more than one minute earlier, the portal SHALL ask the API again who the user is, keeping the page on screen while it asks. If the API answers that the session is no longer valid, the portal SHALL discard the token, remove the loaded data, and open `/entrar`. If the API fails for another reason, the page SHALL stay as it is.

#### Scenario: The session ended while the tab was in the background

- **WHEN** the user returns to a tab whose session was confirmed more than one minute earlier and the API answers that the session is no longer valid
- **THEN** the portal discards the token, removes the loaded data, and opens `/entrar`.

#### Scenario: The user returns within a minute

- **WHEN** the user returns to a tab whose session was confirmed less than one minute earlier
- **THEN** no request asks the API who the user is.

#### Scenario: The API fails when the tab comes back

- **WHEN** the user returns to a tab whose session was confirmed more than one minute earlier and the API fails for a reason other than an invalid session
- **THEN** the page stays on screen, no loading state replaces it, the token is kept, and the address does not change.

### Requirement: Sign-out accepts one request at a time

While a sign-out request is pending, the `Sair` control SHALL read `Saindo…`, SHALL be marked as unavailable to assistive technology, SHALL keep keyboard focus, and SHALL NOT start a second sign-out request when activated again. Every other time the control SHALL read `Sair` and SHALL be available for every role.

#### Scenario: The user selects Sair twice

- **WHEN** a signed-in user selects `Sair` twice while the first request is still pending
- **THEN** the control reads `Saindo…`, exactly one sign-out request is sent, and when it ends the portal opens `/entrar`.

#### Scenario: Every role can sign out

- **WHEN** a seller, a manager, a finance user, or an admin is signed in
- **THEN** the control reads `Sair`, is available, and signs that user out.

### Requirement: Internal addresses stay closed after sign-out

After sign-out, the portal SHALL send any visit to an internal address to `/entrar` without asking the API who the user is, including when the user goes back in the browser history.

#### Scenario: The user goes back after signing out

- **WHEN** a signed-in user who opened two internal pages selects `Sair` and then uses the browser's back button
- **THEN** the address is `/entrar`, the sign-in form is shown, and no internal page heading is shown.

#### Scenario: A visitor without a session opens an internal address

- **WHEN** a visitor without a session opens `/` or any of the ten internal addresses
- **THEN** the portal opens `/entrar` and no request asks the API who the user is.

### Requirement: A rejected session leaves no loaded data

When the API answers that the session of the tab is no longer valid while the portal checks who the user is, the portal SHALL discard the token, SHALL remove every piece of data the portal had loaded, not only the cached session, and SHALL open `/entrar`. This applies the same cleanup as `Sair`, so no path that ends a session keeps data of the previous user.

#### Scenario: The API rejects a session that had loaded data

- **WHEN** a signed-in user whose portal had already loaded data opens an internal address and the API answers that the session is no longer valid
- **THEN** the token is no longer kept for the tab, the cached session and every other loaded data are gone, and the portal opens `/entrar` showing the form heading `Entrar`.

### Requirement: Sign-in presentation remains usable across themes and motion preferences

The sign-in view SHALL keep the same dark appearance across color schemes and viewport widths, and SHALL convey submission progress without relying on animation.

#### Scenario: A user opens and submits the sign-in form

- **WHEN** a user opens the sign-in view and submits valid fields at phone or desktop width in either color scheme
- **THEN** the heading and form SHALL be legible and reachable
- **AND** the in-progress feedback SHALL be visible while the existing submission is pending
- **AND** when reduced motion is requested, the feedback SHALL remain visible without movement
