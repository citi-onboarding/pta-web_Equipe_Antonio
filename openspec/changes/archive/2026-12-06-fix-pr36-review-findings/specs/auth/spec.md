## MODIFIED Requirements

### Requirement: The password never leaves the form

The password SHALL be sent only in the body of the sign-in request. It SHALL NOT appear in an address, in browser storage, in the browser console, or as visible page text after a failed attempt: the field that keeps it SHALL be masked again after every attempt. The `E-mail` and `Senha` fields SHALL turn off spell checking, automatic correction and automatic capitalization, also while the password is shown, so the browser's spelling service and the phone keyboard's dictionary never receive or learn it.

#### Scenario: The password is not exposed

- **WHEN** a visitor submits a password, with or without showing it first, and the sign-in fails with 401 or succeeds
- **THEN** the address contains neither the password nor a `password` parameter, the browser console and storage hold no text containing the password, and after the failure the `Senha` field is masked and the password is not page text.

#### Scenario: A shown password is not checked or corrected

- **WHEN** a visitor types a password and activates `Mostrar senha`
- **THEN** the `Senha` field shows the text with spell checking, automatic correction and automatic capitalization turned off, as before showing it and as in the `E-mail` field
