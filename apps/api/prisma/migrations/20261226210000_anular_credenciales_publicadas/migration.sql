-- Las cuentas de ejemplo se publicaron en un repositorio público con su
-- contraseña, y dos de ellas las crean migraciones anteriores, así que existen
-- también en PRE y PROD.
--
-- 1. Se anula la contraseña solo si SIGUE siendo la publicada: una ya cambiada
--    no se toca. El valor nuevo no es un hash bcrypt, así que ninguna contraseña
--    puede coincidir; la cuenta se recupera restableciéndola.
-- 2. Se cierran las sesiones de esas cuentas en cualquier caso: cambiar la
--    contraseña no revoca los refresh tokens que ya se hubieran emitido.
--
-- Es idempotente. En local, `prisma db seed` vuelve a crear las cuentas.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Se normaliza el prefijo $2b$ de bcrypt a $2a$ (mismo algoritmo), el que
-- entiende pgcrypto. El CASE garantiza que crypt() solo recibe hashes bcrypt.
UPDATE "User"
SET "passwordHash" = 'anulada:' || gen_random_uuid()
WHERE "email" IN (
    'superadmin@vkbacademy.com',
    'admin@vkbacademy.com',
    'admin@cboscar.com',
    'student@vkbacademy.com'
  )
  AND CASE
    WHEN "passwordHash" ~ '^\$2[aby]\$' THEN
      crypt('password123', regexp_replace("passwordHash", '^\$2[by]\$', '$2a$'))
        = regexp_replace("passwordHash", '^\$2[by]\$', '$2a$')
    ELSE FALSE
  END;

UPDATE "RefreshToken"
SET "revoked" = TRUE
WHERE "revoked" = FALSE
  AND "userId" IN (
    SELECT "id" FROM "User"
    WHERE "email" IN (
      'superadmin@vkbacademy.com',
      'admin@vkbacademy.com',
      'admin@cboscar.com',
      'student@vkbacademy.com'
    )
  );
