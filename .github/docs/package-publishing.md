# Package publishing

A published GitHub release sends all 11 public libraries to NuGet.org and GitHub Packages.
The release tag supplies the package version. For example, use `v1.2.0` or `v1.2.0-rc.1`.
Mark suffix versions as GitHub prereleases. Leave the prerelease flag clear for stable versions.

## Registry setup

1. Create the GitHub environment `package-publishing` for `hallojoe/besitos`.
2. Set the Actions variable `NUGET_USER` to your NuGet.org profile name.
3. Add a NuGet trusted publishing policy for repository owner `hallojoe`, repository `besitos`, and environment `package-publishing`.
4. Enter the workflow filename `publish-packages.yml`. Allow new packages and versions under the `Besitos*` scope.
5. For individual publication, add a policy for each intended workflow filename and its package ID.

For example, `publish-besitos-sqlite.yml` publishes `Besitos.Sqlite`.
NuGet authentication uses `NuGet/login@v1` with `id-token: write`. [NuGet trusted publishing](https://learn.microsoft.com/en-us/nuget/nuget-org/trusted-publishing)

GitHub Packages uses the workflow's `GITHUB_TOKEN` with `packages: write`.
Give this repository Actions access to any existing destination packages.

## Manual runs

Select the all-package workflow or a package workflow in GitHub Actions.
Enter a version and select `both`, `nuget`, or `github`.
Enable `dry-run` to build, test, and stage packages without uploading to either registry.

Release runs publish dependencies first. Individual runs require matching dependency versions in the destination registry.
Each run retains the selected packages, symbols, and SHA-256 manifest for 30 days.
NuGet.org receives packages and symbols. GitHub Packages receives packages.
After upload, the workflow downloads each published package and compares its contents with the staged copy.

After a partial upload, retry using the same commit, version, and registry.
The workflow skips duplicate versions and checks their contents.
