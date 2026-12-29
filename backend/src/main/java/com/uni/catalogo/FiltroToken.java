package com.uni.catalogo;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** `Authorization: Bearer <token>` válido = equipo. Sin @Component: lo pone Seguridad, y solo ahí. */
class FiltroToken extends OncePerRequestFilter {
    private static final String PREFIJO = "Bearer ";

    private final SesionesEquipo sesiones;

    FiltroToken(SesionesEquipo sesiones) {
        this.sesiones = sesiones;
    }

    /** El token de la cabecera, o nulo si no trae uno. */
    static String token(String cabecera) {
        return cabecera != null && cabecera.startsWith(PREFIJO) ? cabecera.substring(PREFIJO.length()) : null;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain cadena)
            throws ServletException, IOException {
        var token = token(req.getHeader("Authorization"));
        if (token != null && sesiones.validar(token)) {
            var contexto = SecurityContextHolder.createEmptyContext();
            contexto.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                    "equipo", null, AuthorityUtils.createAuthorityList("ROLE_EQUIPO")));
            SecurityContextHolder.setContext(contexto);
        }
        cadena.doFilter(req, res);
    }
}
