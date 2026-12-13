ALTER TABLE roles
    ADD COLUMN description TEXT;

UPDATE roles
SET description = CASE name
    WHEN 'ADMIN' THEN 'Máximo responsable, responsable de campaña y administrador del sistema. Ve y modifica todo.'
    WHEN 'COORDINATOR' THEN 'Coordina las zonas que tiene asignadas en cada campaña y gestiona los voluntarios de Bancosol.'
    WHEN 'COLLABORATOR-MANAGER' THEN 'Gestiona los voluntarios y grupos de su entidad y los asigna en sus tiendas.'
    WHEN 'GROUP-LEADER' THEN 'Líder de un grupo de su entidad: asigna personas en los turnos que le delegan y registra incidencias.'
END
WHERE deleted_at IS NULL
  AND name IN ('ADMIN', 'COORDINATOR', 'COLLABORATOR-MANAGER', 'GROUP-LEADER');
