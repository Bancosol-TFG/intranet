package es.bancosol.api.roles.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import es.bancosol.api.roles.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoleRepository extends JpaRepository<Role, Integer> {
    boolean existsByName(String name);
    long countByDeletedAtIsNull();
    Optional<Role> findByNameAndDeletedAtIsNull(String name);

    @Query(value = """
            SELECT user_roles.role_id AS "roleId", COUNT(DISTINCT users.id) AS "userCount"
            FROM user_roles
            JOIN users ON users.id = user_roles.user_id
            WHERE user_roles.role_id IN (:roleIds)
              AND user_roles.deleted_at IS NULL
              AND users.deleted_at IS NULL
            GROUP BY user_roles.role_id
            """, nativeQuery = true)
    List<ActiveUserCount> countActiveUsersByRoleIds(@Param("roleIds") Collection<Integer> roleIds);

    interface ActiveUserCount {
        Integer getRoleId();
        Long getUserCount();
    }
}
