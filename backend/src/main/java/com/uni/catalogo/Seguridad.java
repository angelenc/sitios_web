package com.uni.catalogo;

import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Público: ver productos e imágenes y enviar un pedido. Todo lo demás (clientes y pedidos guardados)
 * exige un token del equipo (ver EquipoController). shortcut: un solo usuario en memoria (los fallos de clave se frenan por IP en
 * LimitePeticiones); con más personas, pasar a usuarios en la base.
 */
@Configuration
public class Seguridad {
    @Bean
    SecurityFilterChain cadena(HttpSecurity http, SesionesEquipo sesiones) throws Exception {
        return http
                .csrf(csrf -> csrf.disable()) // sin cookies: el token viaja en la cabecera Authorization
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/error").permitAll() // sin esto, un 400 o 404 se convierte en 401
                        .requestMatchers(HttpMethod.POST, "/api/pedidos", "/api/mis-cotizaciones", "/api/mis-cotizaciones/codigo", "/api/equipo/sesion").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/productos", "/api/productos/**").permitAll()
                        .anyRequest().authenticated())
                .addFilterBefore(new FiltroToken(sesiones), UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(e -> e.authenticationEntryPoint(
                        (req, res, ex) -> res.setStatus(HttpServletResponse.SC_UNAUTHORIZED)))
                // La API solo devuelve datos: nada que cargar ni enmarcar
                .headers(h -> h
                        .referrerPolicy(r -> r.policy(ReferrerPolicy.NO_REFERRER))
                        .contentSecurityPolicy(c -> c.policyDirectives("default-src 'none'; frame-ancestors 'none'")))
                .build();
    }

    /** El nombre del bean importa: es el que busca `.cors(...)`. */
    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.origenes}") List<String> origenes) {
        var cors = new CorsConfiguration();
        cors.setAllowedOriginPatterns(origenes);
        cors.setAllowedMethods(List.of("GET", "POST", "DELETE"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        var fuente = new UrlBasedCorsConfigurationSource();
        fuente.registerCorsConfiguration("/api/**", cors);
        return fuente;
    }

    @Bean
    PasswordEncoder codificador() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService usuarios(@Value("${app.admin.usuario}") String usuario,
                                @Value("${app.admin.clave}") String clave, PasswordEncoder codificador) {
        return new InMemoryUserDetailsManager(
                User.withUsername(usuario).password(codificador.encode(clave)).roles("EQUIPO").build());
    }
}
