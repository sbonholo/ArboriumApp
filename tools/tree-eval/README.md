# How well does one photo work?

`run.mjs` sends about 60 openly licensed photos of recorded trees (`photos.json`: Wikimedia Commons, sizes from Wikidata)
through the same code the app's server uses, for one or more Claude models, and reports species accuracy, size error,
answer time and the real cost. It is paid (the plan line says how much first) and stops before `BUDGET_USD`.

It runs in GitHub, in the workflow "Tree photo test", with the repository secret `ANTHROPIC_API_KEY`.
Change the line in `RUN` (models and effort) and push to start it. Without the secret it only prepares the photos.

Limits: most sized trees are protected old trees in Europe, so they are bigger than street trees; recorded sizes can be
some years older than the photo. Photos without a size are everyday and tropical trees, for the species only.
`find.mjs` is how the photos were found.
