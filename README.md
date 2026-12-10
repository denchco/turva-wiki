# Turva knowledge base

An independent guide to Turva, the open-source clinical safety evidence platform. Read the [wiki](https://denchco.github.io/turva-wiki/) or start with the [interactive evidence demo](https://denchco.github.io/turva-wiki/demo/). Instructions for maintaining the wiki are in the [agent guide](https://denchco.github.io/turva-wiki/llm-wiki/).

## Try the demo

Open the [working hazard log](https://denchco.github.io/turva-wiki/assets/turva-app/app.html). Follow a fictional referral missed at shift handover. Read the linked mitigation, change its evidence note and return to the hazard. The preview uses Turva’s hazard table, hazard detail and mitigation detail components. Changes stay in browser memory and reset on reload.

The [guided comparison](https://denchco.github.io/turva-wiki/demo/#draft-comparison) shows which evidence an issued draft cited and what a reviewer learned later.

The demo illustrates one review task. For the full application and its Docker setup, see the [Turva project](https://github.com/turva-uk/turva/blob/main/demo/README.md).

## Build for GitHub Pages

In **Settings → Pages**, select **GitHub Actions**. On each push to `main`, the Pages workflow builds the application preview from its pinned Turva revision, then packages it with the wiki. It also supports a manual run. GitHub serves the published files. Readers need no account or GitHub API token.

To build the wiki locally with the supplied application preview, install the pinned tools and dependencies listed below and run the following command.

```sh
PAGES_BASE_URL=https://denchco.github.io/turva-wiki/ npm run build:pages
```

The static site is written to `output/pages/`. To rebuild Turva’s interface after editing the preview, follow the [application build instructions](app-demo/README.md). For the maintainer build on your computer, use the local service described below.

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

`npm run jj:phase -- -m "Describe the change"` verifies and records a file-changing maintenance turn. See the [wiki status](https://denchco.github.io/turva-wiki/project/status/) for the current audit finding. Verification writes the receipt and conformance report under `output/verification/`.

The source corpus uses only public project records, public standards and a fictional demonstration. The current evidence review dates to 10 December 2026.
