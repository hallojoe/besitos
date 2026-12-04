#!/usr/bin/env bash
set -euo pipefail

registry="${1:?Specify nuget or github}"
: "${PUBLISH_API_KEY:?Publication credentials are required}"
case "$registry" in
  nuget) destination=(--source https://api.nuget.org/v3/index.json) ;;
  github)
    : "${GITHUB_REPOSITORY_OWNER:?Repository owner is required}"
    : "${GITHUB_ACTOR:?GitHub actor is required}"
    destination=(--source github --configfile .github/actions/publish-packages/NuGet.Config)
    ;;
  *) echo 'Unknown registry. Use nuget or github.' >&2; exit 1 ;;
esac

while IFS= read -r package; do
  dotnet nuget push ".artifacts/publish/$package" \
    "${destination[@]}" --api-key "$PUBLISH_API_KEY" --skip-duplicate --no-symbols
  if [[ "$registry" == 'nuget' ]]; then
    # Push symbols explicitly so a retry can repair a partially published pair.
    dotnet nuget push ".artifacts/publish/${package%.nupkg}.snupkg" \
      "${destination[@]}" --api-key "$PUBLISH_API_KEY" --skip-duplicate
  fi
done < .artifacts/publish/packages.txt
