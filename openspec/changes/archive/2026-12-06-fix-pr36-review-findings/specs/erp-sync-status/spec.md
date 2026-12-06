## MODIFIED Requirements

### Requirement: An administrator runs a synchronization on demand

The `Sincronização` page, available only to ADMIN, SHALL offer a `Sincronizar agora` button that sends one `POST /api/v1/erp-sync/run` with the session token. While the round runs the button SHALL be unavailable, read `Sincronizando…`, and ignore further activation. Every outcome SHALL be announced in a status or alert message in Brazilian Portuguese, without raw API text:

| Answer                                                   | Message                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 200 `completed`                                          | `Sincronização concluída.`                                                         |
| 200 `interrupted`                                        | `Sincronização interrompida antes do fim. Os dados salvos até ali foram mantidos.` |
| 200 `cooling_down` with `until`                          | `O ERP pediu uma pausa. Aguarde até <fim> para sincronizar de novo.`               |
| 409 `already_running`                                    | `Já há uma sincronização em andamento. Aguarde ela terminar.`                      |
| 502 `failed` with `kind`                                 | `A sincronização falhou: <motivo>. Tente novamente em alguns minutos.`             |
| 403                                                      | `Você não tem permissão para sincronizar.`                                         |
| network error, timeout, other status, contract violation | `Não foi possível sincronizar agora. Tente novamente em instantes.`                |

The `<fim>` SHALL be the end of the pause in Recife time: `HH:MM` when it falls on the current Recife calendar day, and `dd/mm às HHhMM` on a later day, since the ERP can ask for a pause of up to 24 hours. The `<motivo>` SHALL describe the failure kind in Portuguese: `rate_limited` as `o ERP limitou as consultas`, `unavailable` as `o ERP está fora do ar`, `rejected_credentials` as `o ERP recusou as credenciais do portal`, `timeout` as `o ERP demorou demais para responder`, `invalid_payload` as `o ERP enviou dados fora do formato`, `lease_lost` as `outra execução assumiu a rodada`, `unexpected` as `erro inesperado no servidor`, `not_found` as `o ERP não encontrou o recurso`, `invalid_request` as `o ERP recusou a consulta`, and any other kind as `erro inesperado (código <kind>)`, showing the code only when it has at most 40 lowercase letters, digits or underscores and `erro inesperado` otherwise. A 401 SHALL end the session as for any protected request. After any answer, the header status badge and the runs list SHALL be read again.

#### Scenario: A successful round refreshes the status

- **WHEN** an admin activates `Sincronizar agora` and the API answers 200 `completed`
- **THEN** exactly one run request is sent, the button reads `Sincronizando…` and is unavailable until the answer, `Sincronização concluída.` is announced, and the status badge and runs list are requested again

#### Scenario: The ERP asks for a pause

- **WHEN** the API answers 200 `cooling_down` with `until` `2026-12-05T18:40:00Z` at noon of 05/12/2026 in Recife
- **THEN** the page announces `O ERP pediu uma pausa. Aguarde até 15:40 para sincronizar de novo.`

#### Scenario: A pause that ends on a later day shows the date

- **WHEN** the API answers 200 `cooling_down` with `until` `2026-12-06T12:00:00Z` at noon of 05/12/2026 in Recife
- **THEN** the page announces `O ERP pediu uma pausa. Aguarde até 06/12 às 09h00 para sincronizar de novo.`

#### Scenario: Server-side failure kinds are named

- **WHEN** the API answers 502 `failed` with kind `unexpected`, `not_found` or `invalid_request`
- **THEN** the reason reads respectively `erro inesperado no servidor`, `o ERP não encontrou o recurso` or `o ERP recusou a consulta`, without a code

#### Scenario: A round fails or is already running

- **WHEN** the API answers 502 `failed` with kind `unavailable`, or 409 `already_running`
- **THEN** the page shows respectively `A sincronização falhou: o ERP está fora do ar. Tente novamente em alguns minutos.` or `Já há uma sincronização em andamento. Aguarde ela terminar.` and the button is available again

#### Scenario: Forbidden and unreachable

- **WHEN** the API answers 403, or the request cannot reach the API
- **THEN** the page shows respectively `Você não tem permissão para sincronizar.` or `Não foi possível sincronizar agora. Tente novamente em instantes.`

#### Scenario: Only the admin sees the action

- **WHEN** a SELLER, MANAGER or FINANCE user opens `/sincronizacao`
- **THEN** the access-denied page appears and no run request can be sent
