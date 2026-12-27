#!/bin/bash
set -euo pipefail
export PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin
export GIT_TERMINAL_PROMPT=0
umask 077

# Install outside the checkout as the deployment key's forced command.
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ ([0-9a-f]{40})$ ]] || exit 1
revision=${BASH_REMATCH[1]}
app="$HOME/Developments/apps/potion-and-blade"
service="gui/$(id -u)/space.hailq.potion-and-blade"
lock="$app.deploy-lock"
mkdir "$lock" || { echo "Another deployment is running."; exit 1; }
trap 'rmdir "$lock"' EXIT
stage=$(mktemp -d "$app.deploy.XXXXXXXX")
trap 'rm -rf "$stage"; rmdir "$lock"' EXIT

git clone --quiet --depth 1 --branch main https://github.com/hailq/potion-and-blade.git "$stage/game"
[[ $(git -C "$stage/game" rev-parse HEAD) == "$revision" ]] || {
  echo "Requested revision is no longer the tip of main."
  exit 1
}
(
  cd "$stage/game"
  npm ci --omit=dev --ignore-scripts
  npm test
)
[[ -z $(git -C "$app" status --porcelain --ignored -- . ':!node_modules') ]] || {
  echo "The live checkout has local changes."
  exit 1
}
launchctl print "$service" >/dev/null
previous="$app.previous"
if [[ -e "$previous" ]]; then
  [[ -d "$previous/.git" && -z $(git -C "$previous" status --porcelain --ignored -- . ':!node_modules') ]] || exit 1
  mv "$previous" "$stage/older"
fi
mv "$app" "$previous"
rollback() {
  if [[ -d "$app" ]]; then mv "$app" "$stage/failed"; fi
  mv "$previous" "$app"
  launchctl kickstart -k "$service"
  echo "Restored the previous checkout."
}
if ! mv "$stage/game" "$app" || ! launchctl kickstart -k "$service" ||
    ! curl -fsS --retry 8 --retry-connrefused --max-time 5 http://127.0.0.1:8080/online.html -o "$stage/page" ||
    ! cmp -s "$stage/page" "$app/online.html"; then
  rollback
  exit 1
fi
echo "Deployed $revision on the Mac mini."
