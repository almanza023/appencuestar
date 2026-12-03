import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

const validateSession = (): boolean => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isAuthenticated() && !authService.isSessionExpired()) {
        return true;
    }

    authService.logout();
    router.navigate(['/auth/login']);
    return false;
};

export const authGuard: CanActivateFn = () => validateSession();
export const authChildGuard: CanActivateChildFn = () => validateSession();

/** Guard que bloquea el acceso a rutas administrativas para roles restringidos.
 *  Si el usuario tiene un rol restringido se redirige a /pages/encuestas. */
export const roleGuard: CanActivateFn = (_route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const currentUrl = state.url || '/';

    if (authService.canAccessByRole(currentUrl)) {
        return true;
    }

    router.navigate(['/pages/encuestas']);
    return false;
};

/** Guard que exige contexto de trabajo (proyecto y formulario) guardado en localStorage.
 *  Si no existe, redirige a /pages/encuestas para que el usuario lo seleccione desde el topbar. */
export const contextSelectionGuard: CanActivateFn = () => {
    const router = inject(Router);

    const proyectoId = Number(localStorage.getItem('contexto_proyecto_id'));
    const formularioId = Number(localStorage.getItem('contexto_formulario_id'));
    const hasProyecto = !isNaN(proyectoId) && proyectoId > 0;
    const hasFormulario = !isNaN(formularioId) && formularioId > 0;

    if (hasProyecto && hasFormulario) {
        return true;
    }

    router.navigate(['/pages/encuestas']);
    return false;
};
