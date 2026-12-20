#!/usr/bin/env bash
set -ue

cd "$(dirname "$0")/.."

# A version cannot be staged twice, so skip the packages whose git tag created below exists.
filters=()
for package_json in packages/*/package.json; do
  if [[ "$(jq -r .private "$package_json")" == "true" ]]; then
    continue
  fi
  name=$(jq -r .name "$package_json")
  v=$(jq -r .version "$package_json")
  if ! git ls-remote --exit-code --tags origin "refs/tags/$name@$v" > /dev/null; then
    filters+=("--filter=$name")
  fi
done

if [[ ${#filters[@]} -eq 0 ]]; then
  echo "Skip staging because every package has already been staged or published"
  exit 0
fi

# `npm stage publish` does not replace the `workspace:*` specifier, so pnpm is used here.
pnpm stage publish --recursive --no-git-checks "${filters[@]}"

tags_before=$(git tag --list | LC_ALL=C sort)
vp exec changeset git-tag
tags_after=$(git tag --list | LC_ALL=C sort)

# dotansimha/changesets-action finds the released packages by the `New tag: <name>@<version>` lines in
# stdout to create GitHub Releases, but `changeset git-tag` of changesets v3 no longer prints them.
LC_ALL=C comm -13 <(echo "$tags_before") <(echo "$tags_after") | sed 's/^/New tag: /'
