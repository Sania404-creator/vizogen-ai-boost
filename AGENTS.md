<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- CRM sales reporting uses `getSalesDashboard` with IST date bounds from URL search parameters so metrics stay database-filtered, shareable, and consistent with Leads.
- Billing issuer and terms type are stored per document, while shared social-media terms and payment helpers live in a client-safe module, so CRM, customer pages and PDFs stay consistent without changing historical documents.
- CRM billing emails, payment links, PDF QR codes and API purchases use the shared billing payment account constant to prevent recipient mismatches; API buttons and browser-generated QR codes use the same exact-amount payment link.
- Hosted Razorpay payment buttons mount their scripts only after terms acceptance in the pricing dialog; amounts and payment completion remain provider-managed, not inferred from a script load.
- Shared subscription pricing supplies the Starter checkout configuration by default so every pricing section uses the same purchase flow.
