# Manual screen-reader test script

Automated checks (see `web/lib/__tests__/a11y.test.tsx`) catch missing labels
and roles, but they cannot confirm that a screen reader announces a flow in a
way a person can act on. Run this script before opening a PR that changes
navigation, forms, or wallet connection.

Test with at least one of:

- **NVDA** + Firefox or Chrome on Windows.
- **VoiceOver** + Safari on macOS (`Cmd+F5` to toggle).

Use the production build against the testnet. Start at the app root with the
focus on the document body, and complete each flow once with the mouse and once
with the keyboard only.

## Keyboard conventions

- `Tab` / `Shift+Tab` move between controls; `Enter` activates links and
  buttons; `Space` activates buttons.
- `H` jumps between headings, `B` between buttons, `F` between form fields
  (NVDA); `VO+Cmd+H` / `VO+Cmd+B` / `VO+Cmd+J` are the VoiceOver equivalents.
- A dialog must trap focus, close on `Escape`, and return focus to the button
  that opened it.

## Flow 1 — Connect a wallet

1. Tab to **Connect wallet** and press `Enter`.
   - Expected: a dialog is announced, e.g. "Connect a wallet, dialog". Focus
     moves inside it.
2. With `B`, move through the wallet list.
   - Expected: each item is announced as a button with its name and a second
     line such as "Last used" or "Stellar wallet".
3. Press `Enter` on a wallet.
   - Expected: the dialog closes and the header announces the connected wallet
     and a shortened address. "Connecting…" is announced while in progress.
4. If the chosen wallet is on the wrong network, a banner is announced.
   - Expected: "Wrong network" with a button to switch, reachable by `Tab`.
5. Press `Enter` on **Disconnect**.
   - Expected: focus returns to **Connect wallet**.

## Flow 2 — Create an invoice

1. Navigate to **New invoice** and press `Enter`.
   - Expected: the page heading "New invoice" is announced.
2. Fill each field with `Tab` and typing.
   - Expected: each field announces its label, type, and any format hint.
     Amounts are spoken naturally ("1,000.5 U S D C"), not letter-fragmented.
3. Submit with **Create invoice**.
   - Expected: a status message announces success (or the error text), and
     focus moves to the created invoice heading.
4. Reopen **Invoice preview** from the created invoice.
   - Expected: a labelled dialog with the invoice details; `Escape` closes it
     and returns focus to the preview button.

## Flow 3 — Pay an invoice

1. Open a payment link and wait for the invoice heading.
   - Expected: status ("Pending" or "Paid") and amount are announced as text,
     not conveyed by colour alone.
2. Tab to **Copy payment link** and press `Enter`.
   - Expected: a live region announces "Copied".
3. Tab to **Pay invoice** and press `Enter`.
   - Expected: the selected wallet and amount are read back before signing.
4. Confirm the signature in the wallet.
   - Expected: status changes to "Paid" and a success status is announced; a
     "View on explorer" link is reachable by `Tab`.

## Reporting

Record the screen reader + browser combination, the flow, the step number, and
what was announced versus expected. File differences as accessibility issues
rather than silently weakening the axe rules.
