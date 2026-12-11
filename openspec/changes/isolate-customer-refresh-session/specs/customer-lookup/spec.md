## ADDED Requirements

### Requirement: Manual refresh session isolation

The portal SHALL apply a refresh result only to the session that started it. An unauthorized response in that session SHALL end the session without announcing a generic refresh error.

#### Scenario: Late response after sign-in as another seller

- **GIVEN** two different sellers are authorized to view the same customer
- **WHEN** the first seller starts a refresh, signs out, and the second seller opens the record before the refresh response arrives
- **THEN** the displayed and cached record keep the values read by the second session

#### Scenario: Session expires during refresh

- **WHEN** a manual refresh answers 401 in the current session
- **THEN** the portal opens sign-in without announcing the generic refresh failure

#### Scenario: An expired previous session answers late

- **GIVEN** a second seller has signed in and opened the record while a refresh from the first seller is pending
- **WHEN** the first seller's refresh answers 401
- **THEN** the portal keeps the second seller signed in and continues showing the second seller's record
