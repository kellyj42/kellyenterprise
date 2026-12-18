
#!/bin/bash

set -e

echo "================================"
echo " K.E DEVELOPMENT ENVIRONMENT"
echo "================================"

CONTAINER="ke-business-pg-restored"

# 1. Start PostgreSQL if necessary
if [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER")" != "true" ]; then
    echo "Starting PostgreSQL..."
    docker start "$CONTAINER"
else
    echo "PostgreSQL is already running."
fi

# 2. Wait for PostgreSQL readiness
echo "Checking database..."

until docker exec "$CONTAINER" pg_isready -U postgres >/dev/null 2>&1; do
    sleep 2
done

echo "Database is ready!"

# 3. Check whether Next.js is already running
PID_FILE=".next/dev/server.pid"

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")

    if kill -0 "$PID" 2>/dev/null; then
        echo "Next.js is already running (PID: $PID)."
        echo "Open your existing Codespaces port."
        exit 0
    fi
fi

# 4. Start Next.js
echo "Starting K.E application..."
npm run dev

