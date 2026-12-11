---
title: Gestión de accesos y contraseñas
description: Reglas de contraseñas, autenticación multifactor, solicitudes y revisiones de acceso, y bajas de cuentas.
tags: [seguridad, accesos, contraseñas, mfa]
---

# Gestión de accesos y contraseñas

Este estándar desarrolla la política de seguridad de la información. Lo mantiene el equipo de Identidad, dentro del área de Seguridad.

## Contraseñas

Seguimos las recomendaciones actuales: contraseñas largas, sin cambios periódicos forzados y con verificación contra filtraciones conocidas.

- Longitud mínima: **14 caracteres**. Recomendamos una frase de contraseña de cuatro palabras o más.
- No exigimos cambios cada cierto tiempo. **Cambia la contraseña solo si sospechas que alguien la conoce** o si Seguridad te lo pide.
- El sistema de identidad rechaza contraseñas que aparecen en listas de filtraciones públicas.
- Guarda todas las contraseñas de trabajo en el **gestor de contraseñas corporativo**. No las guardes en el navegador, en notas ni en hojas de cálculo.
- Nunca compartas una contraseña, ni con tu líder ni con la Mesa de Ayuda. La Mesa de Ayuda nunca te la pide.

Después de **10 intentos fallidos**, la cuenta se bloquea durante **15 minutos**.

## Autenticación multifactor (MFA)

La MFA es obligatoria en todas las cuentas de la empresa.

| Grupo                                             | Segundo factor permitido                              |
| ------------------------------------------------- | ----------------------------------------------------- |
| Todas las personas                                | Aplicación de autenticación con notificación y código |
| Administradores de sistemas, Finanzas y Tesorería | Llave de seguridad física FIDO2                       |

El SMS **no** se acepta como segundo factor, porque es vulnerable al cambio fraudulento de SIM. La Mesa de Ayuda entrega dos llaves FIDO2 a cada persona del segundo grupo: una para uso diario y una de respaldo.

## Solicitud de acceso

1. Abre un ticket "Solicitud de acceso" en la Mesa de Ayuda. Indica el sistema, el rol y el motivo.
2. El dueño de los datos del sistema aprueba o rechaza. Tu líder no puede aprobar en lugar del dueño.
3. El equipo de Identidad otorga el acceso. El plazo es de **2 días hábiles** después de la aprobación.

Aplicamos el principio de **mínimo privilegio**: pide solo el acceso que necesitas para tu trabajo actual.

## Acceso de administrador

El acceso de administrador a producción es **temporal**. Se solicita en la herramienta de acceso justo a tiempo y dura como máximo **8 horas**. La herramienta registra cada sesión. Para un incidente SEV1, la persona de guardia puede activar su propio acceso de emergencia y debe justificarlo después.

## Revisión trimestral de accesos

Cada trimestre, cada líder revisa los accesos de su equipo en la herramienta de revisión. Confirma o retira cada acceso. Si un líder no responde en **10 días hábiles**, el sistema retira los accesos no confirmados.

## Cuentas compartidas y cuentas de servicio

- Las cuentas compartidas entre personas están prohibidas.
- Cada cuenta de servicio tiene una persona dueña registrada.
- Las claves de las cuentas de servicio se rotan cada **90 días** o de inmediato si la persona dueña deja la empresa.

## Bajas

| Tipo de salida             | Plazo para desactivar las cuentas              |
| -------------------------- | ---------------------------------------------- |
| Despido                    | Dentro de las 4 horas desde la notificación    |
| Renuncia o fin de contrato | Al final del último día de trabajo             |
| Cambio de área             | Retiro de accesos anteriores en 5 días hábiles |

El Equipo de Personas registra la salida en el sistema de personal. Ese registro activa la baja automática.
