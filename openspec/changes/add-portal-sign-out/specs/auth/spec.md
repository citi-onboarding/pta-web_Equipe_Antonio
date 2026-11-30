## Purpose

Lets DistriLux staff sign in to the web portal with their e-mail and password, keeps the session for the browser tab, and identifies the signed-in user and role for every portal page (PRD US-001, RN-08, RN-14).

## ADDED Requirements

### Requirement: Sair ends the session

When a signed-in user selects `Sair`, the portal SHALL ask the API to end the session using the token of the tab, SHALL discard that token, SHALL remove every piece of data the portal had loaded, and SHALL open `/entrar`. The portal SHALL end the session in the browser whatever the API answers: success, a rejected or expired session, an unavailable service, a network failure, or no answer within the request time limit, and also while the browser reports being offline. The portal SHALL wait at most 3 seconds for the answer to the sign-out request. The portal MUST NOT show the token, an error body, or the API's error detail to the user or write them to the console.

#### Scenario: A manager signs out

- **WHEN** a signed-in manager on `/painel` selects `Sair` and the API confirms that the session ended
- **THEN** one sign-out request carrying the session token is sent, the token is no longer kept for the tab, the portal opens `/entrar` showing the heading `Entrar no portal`, and the menu, the manager's e-mail, and the loaded data are gone.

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
- **THEN** the header shows only the seller's e-mail, the menu shows only the seller's entries, and no e-mail or data of the manager appears.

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
- **THEN** the token is no longer kept for the tab, the cached session and every other loaded data are gone, and the portal opens `/entrar` showing the heading `Entrar no portal`.
