package com.uni.catalogo;

import jakarta.servlet.http.HttpServletResponse;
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

/**
 * Público: ver productos e imágenes y enviar un pedido. Todo lo demás (clientes y pedidos guardados)
 * exige el usuario del equipo. shortcut: un solo usuario en memoria y sin límite de intentos;
 * con más personas, pasar a usuarios en la base y bloquear tras varios fallos.
 */
@Configuration
public class Seguridad {
    @Bean
    SecurityFilterChain cadena(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable()) // sin cookies ni sesión: la clave viaja en la cabecera Authorization
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/error").permitAll() // sin esto, un 400 o 404 se convierte en 401
                        .requestMatchers(HttpMethod.POST, "/api/pedidos", "/api/mis-cotizaciones", "/api/mis-cotizaciones/codigo").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/productos", "/api/productos/**").permitAll()
                        .anyRequest().authenticated())
                // Sin la cabecera WWW-Authenticate el navegador no abre su ventana de clave nativa
                .httpBasic(b -> b.authenticationEntryPoint(
                        (req, res, ex) -> res.sendError(HttpServletResponse.SC_UNAUTHORIZED)))
                .build();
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
