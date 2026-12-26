#!/bin/sh
# Runs the independent groups of tests at the same time. Fails if any group fails.
pids=
for group in 'name-pattern=nights 1 ' 'name-pattern=nights 101 ' 'name-pattern=nights 201 ' 'name-pattern=nights 301 ' 'skip-pattern=nights [0-9]'; do
  node --test --test-reporter=dot "--test-$group" logic.test.js & pids="$pids $!"
done
failed=0
for pid in $pids; do wait "$pid" || failed=1; done
[ $failed = 0 ] && echo ' all groups passed' || echo ' FAILED'
exit $failed
