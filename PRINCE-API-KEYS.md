# Prince search, anime, ePhoto and AI commands

These plugins are loaded automatically from `plugins/` when Prince starts.

## Required for AI

Add this Railway service variable:

- `GEMINI_API_KEY` — Google AI Studio API key. It powers `.ask`, `.ai`, `.gpt`, `.chatbot`, `.codeai`, `.codegen`, `.summarize`, `.summary`, `.tldr`, `.rewrite`, `.explain`, image understanding with `.gemini-vision`, and image generation aliases such as `.imagine`, `.flux`, `.genimage`, and `.nanobananapro`.

Get your key from https://aistudio.google.com/app/apikey.

Optional model overrides:
- `GEMINI_MODEL` — text and image-understanding model; defaults to `gemini-2.5-flash`.
- `GEMINI_IMAGE_MODEL` — image-generation model; defaults to `gemini-2.5-flash-image`.

The bot's AI features now use Google Gemini only. No OpenAI API key or OpenAI model variables are needed.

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
