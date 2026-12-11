# portal-delivery Specification

## Purpose

What the delivered portal enforces at its boundary: the response headers of the container image and the API addresses a build accepts.

## Requirements

### Requirement: Security headers from the container image

The container image SHALL send, on every response including errors, a content security policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` and `Strict-Transport-Security`.

#### Scenario: Any address of the portal

- **WHEN** a page, the health file, an asset or a missing asset is requested
- **THEN** the response carries the seven headers

#### Scenario: API origin of the build

- **WHEN** the image is built with an API address
- **THEN** the content security policy allows connections to the portal itself and to the origin of that address only

### Requirement: Encrypted remote API address

The portal MUST reject an API address that is not `https://`, except `http://` on `localhost`, `127.0.0.1` or `[::1]`.

#### Scenario: Remote plain-text address

- **WHEN** the portal is built with `http://api.example.test`
- **THEN** the build stops and names `VITE_API_URL`

#### Scenario: Local development

- **WHEN** the portal is built with `http://localhost:3001`
- **THEN** the build succeeds
