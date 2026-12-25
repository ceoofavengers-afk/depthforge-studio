# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public issue containing exploit details or credentials. Report it privately through GitHub Security Advisories on this repository.

## Secrets & Media Hygiene

- Store API keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `FAL_KEY`, `REPLICATE_API_TOKEN`, `HUGGINGFACE_TOKEN`) only in `.env` or secret managers — never commit them.
- Generated assets under `renders/`, `tmp/`, and `models/` are git-ignored by default.
- Always validate user-supplied paths and media filenames before passing them to FFmpeg or serving static files.
