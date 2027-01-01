#!/bin/bash
# Build and publish dist/ to the gh-pages branch (baked spaces are gitignored, so they ship from here).
set -e
npm run build 2>&1 | tail -3
touch dist/.nojekyll
du -sh dist | cut -f1
cd dist && rm -rf .git && git init -q -b gh-pages && git add -A && git -c user.name=dsutclif -c user.email=dsutclif@users.noreply.github.com commit -qm "Deploy $(date -Iseconds)"
git push -qf git@github.com:dsutclif/paper-route.git gh-pages && rm -rf .git && echo pushed
