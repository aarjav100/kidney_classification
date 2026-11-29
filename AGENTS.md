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

- Keep imported page markup and interaction repairs in its route file, with captured CSS and media separate, to preserve source structure and cascade.
- Imported document-level attributes are supplied through route staticData and consumed by the root shell to preserve the captured document.
- The requested analysis workflow uses feature-based presentational components, hooks, types and utilities under features/analysis; the page composition stays in its TanStack route to preserve the existing framework and route ownership.
- Only features/analysis/services/analysisApi.ts performs analysis network requests; it adapts the unchanged external API or explicit mock mode without introducing a backend or replacing the model.
- Use the existing shared UI components through shared/ui exports; providers and routing remain in the existing root shell rather than introducing a competing App router.
- The analysis machine owns parallel request outcomes and timing gates; the animation hook owns cancellable slot geometry and phase completion, so visual entry never reveals an early response or stale request.
