## MODIFIED Requirements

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

### Requirement: A successful sign-in opens the role's landing page

When the API accepts the credentials and its response matches the published contract, the portal SHALL keep the session token for the current browser tab and SHALL open the landing page of the returned role: Clientes for SELLER, Painel for MANAGER and FINANCE, Usuários for ADMIN.

#### Scenario: Each role lands on its own page

- **WHEN** a SELLER, MANAGER, FINANCE, or ADMIN user signs in with correct credentials
- **THEN** the portal opens `/clientes`, `/painel`, `/painel`, or `/usuarios` respectively, with that role's menu and the user's e-mail in the menu.

#### Scenario: A response outside the contract is rejected

- **WHEN** the API answers 200 with an empty token, a role outside SELLER, MANAGER, FINANCE, and ADMIN, a missing user field, or a body that is not JSON
- **THEN** the portal stays on `/entrar`, keeps no token, and shows `Não foi possível entrar agora. Tente novamente em instantes.`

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

### Requirement: A rejected session leaves no loaded data

When the API answers that the session of the tab is no longer valid while the portal checks who the user is, the portal SHALL discard the token, SHALL remove every piece of data the portal had loaded, not only the cached session, and SHALL open `/entrar`. This applies the same cleanup as `Sair`, so no path that ends a session keeps data of the previous user.

#### Scenario: The API rejects a session that had loaded data

- **WHEN** a signed-in user whose portal had already loaded data opens an internal address and the API answers that the session is no longer valid
- **THEN** the token is no longer kept for the tab, the cached session and every other loaded data are gone, and the portal opens `/entrar` showing the form heading `Entrar`.

## ADDED Requirements

### Requirement: Sign-in presentation remains usable across themes and motion preferences

The sign-in view SHALL keep the same dark appearance across color schemes and viewport widths, and SHALL convey submission progress without relying on animation.

#### Scenario: A user opens and submits the sign-in form

- **WHEN** a user opens the sign-in view and submits valid fields at phone or desktop width in either color scheme
- **THEN** the heading and form SHALL be legible and reachable
- **AND** the in-progress feedback SHALL be visible while the existing submission is pending
- **AND** when reduced motion is requested, the feedback SHALL remain visible without movement
