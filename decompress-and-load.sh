#!/bin/bash
set -e

echo "Decompressing and loading fineract data..."
zstd -d -c /tmp/load-fineract-data.sql.zst | psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "fineract_default"
echo "Fineract data loaded successfully."
