# Lingo Lite releases

Before merging the bootstrap, use the infrastructure deployment record to confirm the deployed SHA is the current `lingo-lite` `main` SHA. The owner creates `v1.0.0` on that exact commit as the baseline. The tag records the existing deployment and does not need a GitHub Release. Keep the public non-semver `echo-models-1` release and its assets. The Docker build downloads checksummed Echo models from it. Semantic version planning ignores that tag.

In infrastructure, enable `deploy_mode: release` for `lingo-lite` and configure its production health check. Confirm the infra workflow supports `app`, `release_tag`, `release_sha` and `request_id`. The Turinglabs Deploy GitHub App needs OIDC trust for `turinglabs-biz/lingo-lite/.github/workflows/release.yml@refs/heads/main` for main pushes only. Its installation on `vps-infrastructure` grants Actions write access. The app workflow tests the push SHA before writing a tag or GitHub Release and requests an exact release from infra using a short-lived scoped token.

The root build copies the repo into the Vite build stage and ships the compiled `dist` through nginx. The bootstrap paths in `config.json` are exact Docker context exclusions tied to the reviewed Dockerfile plus the previous and new ignore blobs. Future unreviewed Docker changes and unknown paths are release inputs. The kit handles duplicate and out-of-order runs and uses the prior semantic tag for the changelog. Breaking Conventional Commits bump major, `feat` bumps minor, and other runtime changes bump patch.

The public check requires HTTP 200 HTML with the exact title `Lingo Lite` at https://lingolite.turinglabs.online/. Use the matching infrastructure run to verify which SHA was deployed.

## Shared test gate

Keep the reusable `test.yml` on `pull_request` and `workflow_call` and check out the event SHA with `fetch-depth: 0` and `persist-credentials: false`. After the test workflow owner finishes, add the following command to the release helper job for both PRs and main pushes.

```sh
python3 -B -m unittest discover -s .github/release -v
```

On pull requests, run the read-only preview after the suite.

```sh
python3 -B .github/release/release.py plan --allow-missing-baseline
```

The preview tolerates a missing baseline during rollout. The main release job requires the baseline before publishing. See the canonical kit in `turinglabs-biz/vps-infrastructure/release-kit/` when synchronizing the vendor files.
