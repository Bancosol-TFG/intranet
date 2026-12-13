package es.bancosol.api.users.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.bancosol.api.roles.repository.RoleRepository;
import es.bancosol.api.users.entity.User;
import es.bancosol.api.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
@Order(Ordered.LOWEST_PRECEDENCE)
public class AdminBootstrapRunner implements ApplicationRunner {
    private static final int ADMIN_ROLE_ID = 1;

    private final UserRepository repository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${auth.admin-email:}")
    private String adminEmail;

    @Value("${auth.admin-password:}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        if (adminEmail.isBlank() && adminPassword.isBlank()) return;
        if (adminEmail.isBlank() || adminPassword.isBlank()) {
            throw new IllegalStateException("ADMIN_EMAIL y ADMIN_PASSWORD deben configurarse juntas.");
        }
        if (roleRepository.findById(ADMIN_ROLE_ID).isEmpty()) {
            throw new IllegalStateException("Debe existir un rol activo con ID 1 para crear la cuenta de bootstrap.");
        }
        String email = UserService.normalizeEmail(adminEmail);
        if (repository.existsByEmail(email)) return;
        User admin = repository.saveAndFlush(new User("Administrador", null, null, email,
                passwordEncoder.encode(adminPassword)));
        repository.assignRole(admin.getId(), ADMIN_ROLE_ID);
    }
}
