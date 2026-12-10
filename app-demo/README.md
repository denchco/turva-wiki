# Turva product preview

This static client imports Turva’s unmodified `HazardTable`, `HazardDetail` and `MitigationDetail` from revision [a314727316de8b1452cde85a9658c6b1a43b0e0c](https://github.com/turva-uk/turva/tree/a314727316de8b1452cde85a9658c6b1a43b0e0c/frontend/src/components/safety). The wiki adaptation supplies the standalone page, fictional handover records, navigation and an in-memory evidence editor. The example assessment is fixed. The upstream application gets its assessment from its server.

## Build

Use Node 26 (tested with 26.15.0), npm, Git, tar and Python 3. From the wiki checkout, run:

```sh
git clone https://github.com/turva-uk/turva.git /tmp/turva-upstream
node app-demo/build.mjs --upstream /tmp/turva-upstream
```

The build reads the pinned Git object, installs the upstream lockfile with `npm ci` and runs Vite in a temporary directory. It writes to `docs/assets/turva-app/`. Use `--output /path/to/output` to select another destination. If you have already installed that lockfile, `--modules /path/to/installed/node_modules` reuses those packages for an offline build.

From an extracted `source.zip`, run `node build.mjs --output ./public-demo`. Edit the files in its `frontend/` directory to change the preview. The archive includes the exact dependency lock. Each distributed dependency also has a source reference in `DEPENDENCY-INVENTORY.json`. See `NOTICE.txt`, the licence and the third-party notices distributed with the client.

## Open the preview

Serve the output directory over HTTP and open `app.html`. The wiki hosts this file under `assets/turva-app/` and supplies the return link to `demo/`. Module, font and stylesheet URLs are relative, so project Pages sites can use a repository subpath. Normal wiki builds use the distributed client and do not fetch or compile Turva.

The preview opens in the wiki’s light, Wide layout. When opened from the published or local wiki, it follows the reader’s saved theme and width. These display preferences are independent of the fictional evidence note.

Open HAZ-001, then MIT-001. Edit the evidence note and apply it. Return to the hazard and reopen the mitigation to inspect the changed note. Reload to restore the original evidence on the current screen. **Reset demo** restores the fictional record and returns to the hazard log. The client runs without a Turva server or Storybook and uses no browser storage for the evidence.
