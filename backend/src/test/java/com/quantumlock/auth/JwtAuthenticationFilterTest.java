package com.quantumlock.auth;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class JwtAuthenticationFilterTest {

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Invalid Bearer token clears context and continues filter chain cleanly without throwing")
    void invalidBearerToken_doesNotThrow() throws Exception {
        JwtService jwtService = mock(JwtService.class);
        AppUserDetailsService uds = mock(AppUserDetailsService.class);
        when(jwtService.validateToken("bad.jwt.token")).thenThrow(new SecurityException("Invalid JWT"));

        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService, uds);
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/v1/auth/check-tenant");
        req.addHeader("Authorization", "Bearer bad.jwt.token");
        MockHttpServletResponse res = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(req, res, chain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(chain, times(1)).doFilter(req, res);
    }
}
