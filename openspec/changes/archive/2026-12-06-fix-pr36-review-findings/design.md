## Context

See proposal.md (Why). Since PR #36 a line's quantity saves on its own. The line remembered the last text it handed to the page and kept the field while that text differed from the confirmed quantity. When the page decided not to save (the text equalled the draft, or a queued quantity ended equal to it) that memory stayed, so a later confirmed change of the line, such as an add from the search, never reached the field. The invalid-quantity message lived in the editor's shared error area, which every later save cleared.

## Goals / Non-Goals

**Goals:** the field never shows a quantity different from the saved one when nothing is waiting for it; an invalid entry keeps its message on its line; credential fields without spelling help; a correct pause end; named failure reasons.

**Non-Goals:** blocking navigation while a quantity is queued (36.10, with PR #34); the toggle name (36.3); the pause before the click (36.7); the seller filter history (36.8).

## Decisions

- **The page owns what is still wanted.** The order page keeps, per product code, the latest typed quantity that is queued or being saved and still differs from the draft, and passes it to each line. The line keeps its field only while the seller types (its timer is pending) or while the page wants a quantity different from the confirmed one; otherwise it shows the confirmed quantity. A code leaves the map when its save is confirmed with that quantity, when the page sees it equal to the draft (directly or when the queue is flushed without changes, the case the review's subagent found), when its line disappears, or after a failed save. Rejected: clearing the line's memory when the text equals the draft (with 3 → 5 pending → 3 the field would jump to 5 when the 5 is confirmed); removing entries equal to the draft from a separate effect (the field would flash 5 before the save of 3). The same map is the "not saved yet" signal the order submission of PR #34 needs.
- **The line validates its own quantity.** The line parses the text; an invalid value stays in the field with `Informe uma quantidade inteira de 1 a 9.999.` right under it (`role="alert"`, `text-bad` token, `aria-invalid`, `aria-describedby`), and nothing reaches the page. The message goes away when the text becomes valid or the field returns to the confirmed quantity. The editor's shared error area keeps add and save errors.
- **Credential fields are fixed in one place.** The sign-in field component always sets `spellCheck={false}`, `autoCapitalize="none"` and `autoCorrect="off"`, so a new field cannot forget them.
- **Pause end.** A small shared helper compares two moments on the Recife calendar; the label uses `HH:MM` on the same day and the existing `dd/mm às HHhMM` format otherwise. The current time is a parameter with `Date.now()` as default, so tests fix it.

## Risks / Trade-offs

- [After a refused save, the refused message and an invalid line message can show together] → Both are true; the line message is tied to its field.
- [An invalid entry is replaced if that line's confirmed quantity changes by another path] → Same as before PR #36's follow-up: the field follows the draft, and the seller sees the new quantity.

## Migration Plan

Front-end only; goes to `develop` before the portal release. Rollback is reverting the pull request.
