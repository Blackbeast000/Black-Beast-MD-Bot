# Prince search, anime, ePhoto and AI commands

These plugins are loaded automatically from `plugins/` when Prince starts.

## Required for AI

Add this Railway service variable:

- `OPENAI_API_KEY` — required for `.ask`, `.ai`, `.gpt`, `.codeai`, `.codegen`, `.summarize`, `.summary`, `.tldr`, `.rewrite`, `.explain`, and the image-generation aliases such as `.imagine`, `.flux`, `.genimage`, and `.nanobananapro`.

The key must belong to an OpenAI API project with API billing enabled. A ChatGPT Plus/Free subscription does not automatically provide an API key or API credits.

Optional:
- `OPENAI_MODEL` — text model override; defaults to `gpt-4o-mini`.
- `OPENAI_IMAGE_MODEL` — image model override; defaults to `gpt-image-1`.
- `GEMINI_API_KEY` — used by `.gemini-vision`; if absent, the command uses OpenAI vision and therefore needs `OPENAI_API_KEY`.

## Optional search providers

- `OMDB_API_KEY` — richer movie search for `.moviesearch`, `.movieinfo`, `.imdb`, and `.moviedb`. Without it, movie search uses Wikipedia.
- `AUDD_API_TOKEN` — enables audio-track recognition for `.shazam`.
- `PIXABAY_API_KEY` — enables Pixabay image search for `.pixabay`.

## Notes

- ePhoto graphics are generated locally with Sharp; they do not need a paid ePhoto website/API.
- Anime lookup, reaction images, weather, dictionary, recipes, NASA APOD, and other public-data commands use public services and may be rate-limited or temporarily unavailable.
- `.google`, `.gimage`, `.pinterest`, and `.wallpaper` provide direct search links.
- Social-profile commands open public profile/search links. They do not scrape private accounts or bypass platform restrictions.
- `.ero` is intentionally disabled; `.shazam` needs the AudD token above.
- After adding or changing Railway variables, redeploy/restart the service so Node can read them.
