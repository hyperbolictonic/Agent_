## Before creating anything
State the job in user terms — not the component name — and run:
`node scripts/anti-slop/find-reuse.mjs "<job>"`
- reuse / ambiguous → read the candidate; extend it or say why it is not the same job.
- new → name the capability and why nothing covers it.
- New dialog/view/pane/sheet also needs `@surface <capability> - <summary>`.
After the gates: `node scripts/anti-slop/reuse-scope.mjs --base <base>`.
