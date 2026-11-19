# Security policy

## Reporting a vulnerability

Please report privately through GitHub private vulnerability reporting: open the Security tab of this repository and choose
"Report a vulnerability". The report reaches only the maintainer. Please don't open a public issue.

Include the steps to reproduce and what you expected. Use invented pupil data only.

## What counts

The most important property of Ulas is that pupil records stay in the browser. These are in scope:

- Any way for a pupil name, mark, attendance figure or teacher note to reach a network request, including through the
  Firebase AI Logic SDK falling back to the cloud.
- A request to a model endpoint that does not go through `src/keluar/hantarAwan.ts`.
- A class summary that passes the outbound check while it still contains a name, a MyKad-style number, a phone number or an
  email address.
- Script injection through imported class lists (CSV, TSV or pasted text).

The Firebase web API key and the reCAPTCHA site key are public values that the browser receives by design. Access to the cloud
model is protected by Firebase App Check.

## Supported versions

Only the latest commit on `main` and the live app at https://ulas-hybrid.web.app are supported.
