#!/bin/sh
# Runs the independent groups of tests at the same time. Fails if any group fails.
pids=
for group in 'nights 1 ' 'nights 101 ' 'nights 201 ' 'nights 301 ' '^(?!nights )'; do
  node --test --test-reporter=dot --test-name-pattern="$group" logic.test.js & pids="$pids $!"
done
failed=0
for pid in $pids; do wait "$pid" || failed=1; done
[ $failed = 0 ] && echo ' all groups passed' || echo ' FAILED'
exit $failed
