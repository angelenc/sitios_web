package com.uni.catalogo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Inicio y cierre de sesión del panel del equipo. La clave solo viaja al iniciar; después va el token. */
@RestController
@RequestMapping("/api/equipo")
public class EquipoController {
    public record Acceso(@NotBlank @Size(max = 100) String usuario, @NotBlank @Size(max = 100) String clave) {}

    // Comprueba la clave también para usuarios que no existen, así el tiempo de respuesta no los delata.
    private final DaoAuthenticationProvider proveedor;
    private final SesionesEquipo sesiones;

    public EquipoController(UserDetailsService usuarios, PasswordEncoder codificador, SesionesEquipo sesiones) {
        proveedor = new DaoAuthenticationProvider(usuarios);
        proveedor.setPasswordEncoder(codificador);
        this.sesiones = sesiones;
    }

    @PostMapping("/sesion")
    SesionesEquipo.Sesion iniciar(@Valid @RequestBody Acceso a) {
        try {
            proveedor.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(a.usuario(), a.clave()));
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario o clave incorrectos");
        }
        return sesiones.crear();
    }

    // Sin esto, Spring escribe en el log el valor rechazado: aquí, la clave.
    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    void datosInvalidos() {}

    @PostMapping("/salir")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void salir(@RequestHeader("Authorization") String cabecera) {
        sesiones.cerrar(FiltroToken.token(cabecera)); // Seguridad ya exigió un token válido
    }
}
