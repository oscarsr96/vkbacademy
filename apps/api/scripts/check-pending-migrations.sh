#!/usr/bin/env bash
# Dice si la BD de DATABASE_URL tiene migraciones pendientes y lo deja en
# `pending` (true/false) para el pipeline.
#
# `prisma migrate status` sale con 1 tanto si hay pendientes como si no conecta
# o hay una migración fallida, así que se mira el texto. Lo que no se reconoce
# es un error: nunca se da por "sin pendientes".
set -uo pipefail

OUTPUT=$(npx prisma migrate status 2>&1)
echo "$OUTPUT"

if grep -q 'have failed' <<< "$OUTPUT"; then
  echo "Hay una migración fallida: hay que resolverla a mano" >&2
  exit 1
elif grep -q 'not yet been applied' <<< "$OUTPUT"; then
  PENDING=true
elif grep -q 'Database schema is up to date' <<< "$OUTPUT"; then
  PENDING=false
else
  echo "No se ha podido determinar el estado de las migraciones" >&2
  exit 1
fi

echo "pending=$PENDING" >> "${GITHUB_OUTPUT:-/dev/stdout}"
