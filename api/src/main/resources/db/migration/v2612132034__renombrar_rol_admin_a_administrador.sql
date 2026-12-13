UPDATE roles
SET name = 'Administrador'
WHERE name = 'ADMIN'
  AND deleted_at IS NULL;
