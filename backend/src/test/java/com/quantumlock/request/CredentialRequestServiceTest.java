package com.quantumlock.request;

import com.quantumlock.audit.AuditService;
import com.quantumlock.auth.AppUserRepository;
import com.quantumlock.auth.TenantRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CredentialRequestServiceTest {

    @Mock private CredentialRequestRepository requestRepository;
    @Mock private EmailNotificationRepository emailRepository;
    @Mock private TenantRepository tenantRepository;
    @Mock private AppUserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuditService auditService;

    private PlatformEmailService emailService;
    private CredentialRequestService service;

    @BeforeEach
    void setUp() {
        emailService = new PlatformEmailService("admin@quantumlock.io", "http://localhost:5173", "", null);
        service = new CredentialRequestService(
                requestRepository, emailRepository, tenantRepository, userRepository,
                passwordEncoder, auditService, emailService);
    }

    @Test
    @DisplayName("createRequest HTML-escapes applicant inputs in email bodies")
    void createRequest_escapesHtmlInEmails() {
        when(tenantRepository.existsByNameIgnoreCase("acme-sec")).thenReturn(false);
        when(requestRepository.findByTenantNameIgnoreCaseAndStatus("acme-sec", "PENDING")).thenReturn(Optional.empty());
        when(requestRepository.save(any(CredentialRequest.class))).thenAnswer(inv -> {
            CredentialRequest cr = inv.getArgument(0);
            cr.setId(UUID.randomUUID());
            return cr;
        });

        CreateCredentialRequestDto dto = new CreateCredentialRequestDto(
                "<script>alert(1)</script>",
                "alice@acme.io",
                "alice_admin",
                "acme-sec",
                "Security & <Ops>",
                "Need vault for <b>confidential</b> docs"
        );

        service.createRequest(dto);

        ArgumentCaptor<EmailNotification> emailCaptor = ArgumentCaptor.forClass(EmailNotification.class);
        verify(emailRepository, times(2)).save(emailCaptor.capture());

        String adminBody = emailCaptor.getAllValues().get(0).getBodyHtml();
        assertThat(adminBody).doesNotContain("<script>alert(1)</script>");
        assertThat(adminBody).contains("&lt;script&gt;alert(1)&lt;/script&gt;");
    }

    @Test
    @DisplayName("getPublicStatus omits email, username, and sensitive fields")
    void getPublicStatus_omitsSensitiveFields() {
        UUID id = UUID.randomUUID();
        CredentialRequest entity = CredentialRequest.builder()
                .id(id)
                .fullName("Bob")
                .email("bob@secret.io")
                .username("bob_admin")
                .tenantName("bob-org")
                .status("PENDING")
                .createdAt(Instant.now())
                .build();
        when(requestRepository.findById(id)).thenReturn(Optional.of(entity));

        Map<String, Object> status = service.getPublicStatus(id);

        assertThat(status).containsKeys("id", "tenantName", "status", "createdAt");
        assertThat(status).doesNotContainKeys("email", "username", "fullName");
    }
}
