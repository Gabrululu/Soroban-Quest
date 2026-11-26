/**
 * Release workflow shown to players (`.github/workflows/release.yml`): stellar-expert's reusable
 * Soroban build workflow compiles the contract, publishes a GitHub release with the .wasm and
 * creates a build attestation. Pinned to a commit SHA, not a tag or branch, so it can't change
 * under the player.
 */
export const RELEASE_WORKFLOW_SHA = "6b16426dd3a61715ddddf83a2df322a6371fe071";

export const RELEASE_WORKFLOW = `name: Release
on:
  push:
    tags: ["v*"]
permissions:
  id-token: write
  contents: write
  attestations: write
jobs:
  release:
    uses: stellar-expert/soroban-build-workflow/.github/workflows/release.yml@${RELEASE_WORKFLOW_SHA}
    with:
      release_name: \${{ github.ref_name }}
      relative_path: '["contracts/hello-world"]'
      package: hello-world
    secrets:
      release_token: \${{ secrets.GITHUB_TOKEN }}`;
