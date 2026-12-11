## MODIFIED Requirements

### Requirement: The manager requests a contract proposal from an eligible triage

The result page SHALL offer `Propor cadastro` only when the user is a MANAGER, the triage is `classified` as a contract with an identified customer, and the triage and contract sources are both API or both example. Activating it SHALL request a proposal for that triage once, keep the request busy for that document even across leaving and returning to `/triagem/{id}`, announce `Lendo o contrato…` while waiting up to 130 seconds (longer than the 120 seconds the API gives the model), and then open `/triagem/{id}/contrato?proposta={proposalId}` without confirming anything. A failure SHALL keep the triage result visible, SHALL NOT be retried automatically, and SHALL be announced as `Limite de uso da IA atingido. Avise o administrador.` for the `503` of the AI spending limit, `A leitura do PDF está indisponível agora` for any other `503`, `A leitura deste contrato já está em andamento. Espere um pouco e clique de novo.` for the `409` of type `contract-proposal-in-progress`, `Você atingiu o limite de leituras de PDF por hora. Tente novamente mais tarde.` for `429`, `Este PDF já teve uma proposta confirmada ou descartada.` for any other `409`, `Você não tem acesso para propor este cadastro.` for `403`, `A leitura pode ainda estar em andamento. Espere um pouco e clique de novo: a proposta pronta abre sem nova leitura.` when no answer arrives within 130 seconds, and `Não foi possível criar a proposta. Tente de novo.` otherwise, including an answer outside the contract.

#### Scenario: Eligible contract

- **WHEN** a manager views the classified contract `CF-2026-090` with an identified customer and activates `Propor cadastro`
- **THEN** exactly one proposal request is sent for that triage, with no body, and the proposal page opens with no confirm or discard request

#### Scenario: Ineligible result or role

- **WHEN** a seller views the same contract, or a manager views an order, a contract without an identified customer, an unreadable result or a failed result
- **THEN** `Propor cadastro` is absent

#### Scenario: Sources are mixed

- **WHEN** triage uses examples and contracts use the API, or triage uses the API and contracts use examples
- **THEN** `Propor cadastro` is absent and no proposal request is made

#### Scenario: Pending request

- **WHEN** the proposal request has not answered and the manager activates `Propor cadastro` again, even after leaving and returning to `/triagem/{id}`
- **THEN** `Lendo o contrato…` is announced and no second request is sent

#### Scenario: Refused or unavailable request

- **WHEN** the proposal request answers `503` (spending limit or other), `409` (in progress or decided), `429`, `403`, `500`, or `201` outside the contract
- **THEN** the matching message appears, the triage result stays visible, the address does not change, and exactly one request was sent

#### Scenario: A slow proposal still arrives

- **WHEN** the proposal answer arrives after 100 seconds
- **THEN** the proposal page opens without any error and exactly one proposal request was made

#### Scenario: No answer within the limit

- **WHEN** nothing arrives within 130 seconds
- **THEN** `A leitura pode ainda estar em andamento. Espere um pouco e clique de novo: a proposta pronta abre sem nova leitura.` appears, the triage result stays visible, and exactly one proposal request was made

## ADDED Requirements

### Requirement: The proposal page warns about instructions in the document

When the proposal has `maliciousInstruction`, the page SHALL show, before the
form, `Este PDF tinha instruções para o sistema. Confira cada campo com o trecho
do PDF antes de confirmar.` The warning MUST NOT block confirming or
discarding. In `example` mode a second sample contract SHALL show it.

#### Scenario: Flagged proposal

- **WHEN** a manager opens a flagged proposal
- **THEN** the warning is shown and the proposal can still be confirmed

#### Scenario: Ordinary proposal

- **WHEN** the proposal is not flagged
- **THEN** there is no warning

#### Scenario: Flagged sample

- **WHEN** a manager in `example` mode proposes the second sample contract
- **THEN** the warning is shown without any request
