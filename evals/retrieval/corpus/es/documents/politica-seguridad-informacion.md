---
title: Política de seguridad de la información
description: Clasificación de datos, cifrado, reporte de incidentes, parches, dispositivos y capacitación en Cordillera Labs.
tags: [seguridad, datos, incidentes, cumplimiento]
---

# Política de seguridad de la información

**Responsable:** Martín Aguirre, director de Seguridad de la Información (CISO)
**Versión:** 3.2
**Revisión:** una vez al año, cada mes de enero

## 1. Objetivo y alcance

Esta política protege la confidencialidad, la integridad y la disponibilidad de la información de Cordillera Labs y de sus clientes. Aplica a todas las personas empleadas, contratistas y proveedores con acceso a nuestros sistemas, en cualquier país y en cualquier dispositivo.

Las políticas específicas, por ejemplo la gestión de accesos y contraseñas o el uso de IA generativa, desarrollan esta política. Si hay una contradicción, esta política tiene prioridad.

## 2. Clasificación de la información

Cada dato tiene una de cuatro clases. El dueño de la información define la clase. Si no sabes la clase, trata el dato como Confidencial.

| Clase        | Ejemplos                                                                    | Controles mínimos                                                            |
| ------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Pública      | Sitio web, comunicados de prensa, documentación pública del producto        | Ninguno especial                                                             |
| Interna      | Organigrama, políticas internas, actas de reuniones generales               | Solo personas de la empresa                                                  |
| Confidencial | Contratos, datos financieros, código fuente, datos personales de empleados  | Acceso por necesidad, cifrado en tránsito, no compartir fuera sin NDA        |
| Restringida  | Datos de tarjetas, credenciales, datos de salud, bases de datos de clientes | Acceso nominal aprobado, cifrado en reposo y en tránsito, registro de acceso |

Marca los documentos Confidenciales y Restringidos con su clase en el encabezado o en el nombre del archivo.

## 3. Cifrado

- Todas las laptops tienen el **disco completo cifrado**. La Mesa de Ayuda lo activa antes de la entrega.
- Los datos Restringidos se cifran en reposo con **AES-256**.
- Toda transmisión de datos Confidenciales o Restringidos usa **TLS 1.2 o superior**.
- Las claves de cifrado de producción se guardan en el servicio de gestión de claves de la nube. Nunca en el código ni en un archivo de configuración.

## 4. Reporte de incidentes de seguridad

Un incidente es cualquier evento que puede afectar la información: un correo de phishing con clic, una laptop perdida, un acceso no autorizado, una fuga de datos o un comportamiento extraño de un sistema.

**Reporta todo incidente dentro de 1 hora** desde el momento en que lo detectas, por uno de estos canales:

1. El canal de chat **#seguridad-incidentes**.
2. La extensión telefónica interna **4444**, disponible 24 horas.
3. El correo del equipo de Seguridad, solo si los canales anteriores no funcionan.

No intentes investigar por tu cuenta. No borres correos ni archivos relacionados.

El equipo de Seguridad clasifica cada incidente por severidad:

| Severidad | Descripción                                                      | Primera respuesta | Informe a la dirección |
| --------- | ---------------------------------------------------------------- | ----------------- | ---------------------- |
| SEV1      | Fuga confirmada de datos Restringidos o caída total del servicio | 15 minutos        | Inmediato              |
| SEV2      | Compromiso de una cuenta o de un servidor                        | 1 hora            | Dentro de 4 horas      |
| SEV3      | Malware contenido, phishing con clic sin credenciales entregadas | 4 horas           | Informe semanal        |
| SEV4      | Evento sospechoso sin impacto confirmado                         | 1 día hábil       | Informe mensual        |

Si un incidente afecta datos personales, Legal evalúa la notificación a la autoridad de protección de datos de cada país dentro de los plazos legales.

## 5. Gestión de vulnerabilidades

Seguridad escanea la infraestructura y las dependencias del código cada semana. Los equipos corrigen las vulnerabilidades en estos plazos, contados desde la publicación del hallazgo:

| Severidad (CVSS) | Plazo máximo de corrección |
| ---------------- | -------------------------- |
| Crítica          | 7 días calendario          |
| Alta             | 30 días calendario         |
| Media            | 90 días calendario         |
| Baja             | Próximo ciclo planificado  |

Una excepción al plazo necesita una aceptación de riesgo firmada por el CISO, con fecha de vencimiento.

## 6. Dispositivos y puesto de trabajo

- La pantalla se bloquea automáticamente después de **5 minutos** sin actividad. Bloquéala a mano siempre que te levantes.
- Aplicamos la política de **escritorio limpio** en las oficinas: no dejes documentos Confidenciales en el escritorio al terminar el día.
- Los puertos USB están **bloqueados para almacenamiento**. Pide una excepción temporal con un ticket a la Mesa de Ayuda.
- Instala software solo desde el portal de autoservicio de la empresa.

### 6.1 Dispositivos personales

Puedes usar tu celular personal para el correo y el chat de la empresa solo con la aplicación de gestión de dispositivos móviles (MDM) instalada. La aplicación separa los datos de la empresa y permite borrarlos a distancia. Nunca guardes datos Restringidos en un dispositivo personal.

## 7. Registros y monitoreo

Los sistemas de producción y de identidad envían sus registros al sistema central de monitoreo. Conservamos los registros de seguridad durante **365 días**. Solo el equipo de Seguridad y Auditoría interna pueden consultarlos.

## 8. Capacitación y concientización

1. Toda persona completa el **curso anual de seguridad** de 45 minutos. El plazo es el **31 de marzo** de cada año. Las personas nuevas lo completan en su primera semana.
2. Seguridad envía **simulaciones de phishing cada trimestre**.
3. Una persona que hace clic en dos simulaciones seguidas completa una capacitación adicional de 30 minutos con el equipo de Seguridad.

## 9. Proveedores

Un proveedor con acceso a datos Confidenciales o Restringidos completa el cuestionario de seguridad durante su alta y firma un acuerdo de confidencialidad. Seguridad revisa a los proveedores críticos una vez al año.

## 10. Incumplimiento

Un incumplimiento de esta política puede llevar a medidas disciplinarias, incluido el despido, según la ley de cada país. Un incumplimiento por un proveedor puede llevar a la terminación del contrato.

## 11. Excepciones

Pide una excepción con un ticket al equipo de Seguridad. Describe el motivo, el riesgo y la duración. El CISO aprueba o rechaza cada excepción. Una excepción dura como máximo 12 meses.
