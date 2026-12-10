# Turva knowledge base

A local research wiki about Turva, the open-source clinical safety evidence platform. Start with the [Human Wiki](http://127.0.0.1:8044/) or the [agent guide](http://127.0.0.1:8044/llm-wiki/). For the clinical application itself, use the [Turva repository](https://github.com/turva-uk/turva).

## Read and maintain

The editable reader pages are in `docs/`. The source register, evidence matrix and validation queue explain the basis and limits of each claim. The linked concepts in `knowledge/` form a portable OKF v0.2 bundle. The generated site, graph and verification reports are local build products.

This installation uses DenchCo Knowledge Base Wiki Standard `v0.1.0-rc.20`. Its selected release and verification evidence are in `config/standard-release.json`. For this workspace, select the installed toolchain from the repository root before using the commands below.

```sh
export PATH="$PWD/.cache/toolchain/bin:$PATH"
npm run service:status
npm run build
npm run verify
```

On a fresh checkout, use Node 24.22.3, npm 11.21.3, uv 0.13.8 and Python 3.12.16. Install with `npm ci`, `uv sync --frozen` and `npm run browser:install`. In a macOS maintainer checkout, use Jujutsu 0.45.1 colocated with Git. Build the site, then run `npm run service:start` to register the loopback service. For a Git-only CI checkout, use `DKBWS_PROVENANCE_MODE=distribution npm run verify`. Full dependency and provenance requirements appear in [the dependency contract](DEPENDENCIES.md).

`npm run jj:phase -- -m "Describe the change"` verifies and records a file-changing maintenance turn. See the [Wiki status](http://127.0.0.1:8044/project/status/) for the current audit finding. Verification writes the receipt and conformance report under `output/verification/`.

The source corpus uses only public project records, public standards and a fictional demonstration. The current evidence review dates to 10 December 2026.
