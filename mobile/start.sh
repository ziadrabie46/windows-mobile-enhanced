#!/bin/sh
# This container shares the Windows container's network. If that container restarts,
# the shared network loses eth0 for good, so exit and let Docker re-join the new one.
set -u
IFACE="${WATCH_INTERFACE:-eth0}"
GRACE="${WATCH_GRACE:-20}"   # Give Windows' container time to start again first.

has_iface() { grep -q "^ *$IFACE:" /proc/net/dev; }

websockify --web /usr/share/novnc 6080 127.0.0.1:5900 &
pid=$!
trap 'kill "$pid" 2>/dev/null; exit 0' TERM INT

seen=0
while kill -0 "$pid" 2>/dev/null; do
  if has_iface; then
    seen=1
  elif [ "$seen" = 1 ]; then
    echo "Network $IFACE disappeared, restarting in ${GRACE}s"
    sleep "$GRACE" & wait $!
    kill "$pid" 2>/dev/null
    exit 1
  fi
  sleep 5 & wait $!
done
wait "$pid"
