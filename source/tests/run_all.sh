#!/usr/bin/env bash
# Every regression suite, in one command: bash source/tests/run_all.sh   (from the repository root)
# Builds first, then: logic and server tests, the demo app (customer phases 1-6, staff apps), and the live build.
# The live-build test serves source/out/vercel locally and passes only read-only calls to the live API.
cd "$(dirname "$0")/.." || exit 1
export PLAYWRIGHT_BROWSERS_PATH=${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}
python3 build.py > /tmp/tr_build.log 2>&1 || { echo "build failed"; tail -5 /tmp/tr_build.log; exit 1; }
pass=(); fail=()
run() { local name=$1; shift; printf '%-22s ' "$name"; if "$@" > "/tmp/tr_test_$name.log" 2>&1; then echo ok; pass+=("$name"); else echo "FAILED  (see /tmp/tr_test_$name.log)"; grep -m3 "FAIL" "/tmp/tr_test_$name.log" | sed 's/^/    /' | cut -c1-200; fail+=("$name"); fi; }
run engine     node tests/engine_test.js
run listings   node tests/listings_test.js
run policy     node tests/policy_test.js
run api        node tests/api_test.js
run demo       python3 tests/demo_test.py
for n in 1 2 3 4 5 6 8; do run "phase$n" node "tests/phase${n}_test.js"; done
run approval   node tests/approval_test.js
run van        node tests/van_test.js
run ridetimes  node tests/ridetimes_test.js
run vansetup   node tests/vansetup_test.js
run paymethods node tests/paymethods_test.js
run bookhandle node tests/bookhandling_test.js
run ux         node tests/ux_test.js
run legal      node tests/legal_test.js
run reconcile  node tests/reconcile_test.js
run components node tests/components_test.js
run home       node tests/home_test.js
run overview   node tests/overview_test.js
run earnings   node tests/earnings_test.js
run payouts    node tests/payouts_test.js
run reports    node tests/reports_test.js
run rentals    node tests/rentals_test.js
run deeplink   node tests/deeplink_test.js
run portals    node tests/portals_test.js
NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=${NODE_EXTRA_CA_CERTS:-/root/.ccr/ca-bundle.crt} node tests/prodbuild/serve.js > /tmp/tr_serve.log 2>&1 & SRV=$!; sleep 1.5
run prodbuild  node tests/prodbuild/prodbuild_test.js
run push       node tests/prodbuild/push_test.js
TEST_GA_ID=G-TEST12345 PORT=8788 NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=${NODE_EXTRA_CA_CERTS:-/root/.ccr/ca-bundle.crt} node tests/prodbuild/serve.js > /tmp/tr_serve_ga.log 2>&1 & SRV2=$!; sleep 1.5
run analytics  env PORT=8788 node tests/prodbuild/analytics_test.js
kill $SRV $SRV2 2>/dev/null
echo; echo "${#pass[@]} passed, ${#fail[@]} failed${fail:+: ${fail[*]}}"; [ ${#fail[@]} -eq 0 ]
