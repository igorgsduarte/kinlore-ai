---
title: Plan de continuidad del negocio
description: Procesos críticos con RTO y RPO, comité de crisis, escenarios, comunicación de emergencia y simulacros.
tags: [operaciones, continuidad, crisis, recuperación]
---

# Plan de continuidad del negocio

**Dueño del plan:** Andrés Molina, director de Operaciones (COO)
**Última revisión:** mayo de 2026
**Próxima revisión:** mayo de 2027

## Propósito

Este plan define cómo Cordillera Labs sigue prestando sus servicios críticos durante una interrupción grave y cómo vuelve a la operación normal. Complementa el plan de respuesta a incidentes de seguridad y los planes técnicos de recuperación de cada equipo de ingeniería.

## Procesos críticos

El análisis de impacto en el negocio identificó estos procesos. El **RTO** (objetivo de tiempo de recuperación) es el tiempo máximo sin servicio. El **RPO** (objetivo de punto de recuperación) es la pérdida máxima de datos aceptable.

| Proceso                       | Dueño                   | RTO      | RPO        |
| ----------------------------- | ----------------------- | -------- | ---------- |
| Plataforma SaaS para clientes | Dirección de Ingeniería | 4 horas  | 15 minutos |
| Soporte a clientes            | Dirección de Soporte    | 8 horas  | 1 hora     |
| Correo y chat corporativo     | TI                      | 24 horas | 4 horas    |
| Facturación a clientes        | Finanzas                | 48 horas | 24 horas   |
| Nómina                        | Equipo de Personas      | 72 horas | 24 horas   |
| Compras y pagos a proveedores | Finanzas                | 5 días   | 24 horas   |

Si la nómina no puede procesarse en el plazo, Tesorería paga a cada persona el mismo monto neto del mes anterior y corrige la diferencia en la nómina siguiente.

## Comité de crisis

El comité de crisis dirige la respuesta. Lo forman:

- Lucía Fernández, directora ejecutiva (CEO), que preside el comité.
- Andrés Molina, COO, que coordina el plan y reemplaza a la CEO si no está disponible.
- Martín Aguirre, CISO.
- La directora del Equipo de Personas.
- El responsable de Comunicaciones.

### Criterios de activación

El COO o la persona de guardia de ingeniería activa el comité cuando ocurre una de estas situaciones:

1. Se espera que un proceso crítico esté interrumpido **más de 2 horas**.
2. Una oficina no se puede usar por más de 1 día hábil.
3. Un incidente de seguridad SEV1.
4. Un evento afecta la seguridad física de las personas.

El comité se reúne en la sala virtual de crisis en un plazo de 30 minutos. Si el chat corporativo no funciona, usa el puente telefónico de emergencia publicado en la tarjeta de bolsillo.

## Escenarios

### Sismo

Las oficinas de Santiago y Ciudad de México están en zonas sísmicas. Después de un sismo fuerte:

1. Evacúa según las instrucciones de las brigadas de la oficina.
2. Confirma tu estado en el sistema de mensajes de emergencia.
3. No vuelvas al edificio hasta que la administración del edificio lo autorice.

### Corte de energía o de internet en una oficina

Las personas trabajan desde casa. Si eso no es posible, la empresa paga un coworking cercano. En Bogotá tenemos un contrato de coworking de respaldo con capacidad para 40 personas.

### Falla de la región principal de la nube

La plataforma SaaS replica sus datos a una **región secundaria** de forma continua. El equipo de plataforma ejecuta el procedimiento de conmutación por error documentado en su manual. El objetivo es cumplir el RTO de 4 horas.

### Ransomware

Se aplica el plan de respuesta a incidentes de seguridad. No pagamos rescates. La recuperación usa las copias de seguridad inmutables.

### Pandemia o restricción de movilidad

Toda la empresa pasa al trabajo remoto. Las laptops y la VPN ya permiten este modo de trabajo.

## Copias de seguridad

Aplicamos la regla **3-2-1**: tres copias de los datos, en dos medios distintos, con una copia fuera del sitio principal. Las copias de producción son inmutables durante 35 días. Cada equipo hace una **prueba de restauración mensual** y registra el resultado.

## Comunicación durante una crisis

- Cada líder contacta a todas las personas de su equipo **dentro de las 2 horas** desde la activación del comité.
- El sistema de mensajes de emergencia envía SMS y llamadas automáticas a los teléfonos registrados en el sistema de personal. Mantén tu teléfono actualizado.
- Solo el responsable de Comunicaciones habla con medios de prensa.
- Soporte informa a los clientes en la página de estado cada 60 minutos mientras dure la interrupción.

## Simulacros

Hacemos dos simulacros al año, en **abril y octubre**. Uno es un ejercicio de mesa con el comité de crisis. El otro es una prueba técnica real de conmutación por error. El COO presenta los resultados y las mejoras a la dirección en el mes siguiente.

## Mantenimiento del plan

El COO revisa este plan una vez al año y después de cada activación real. Cada dueño de proceso confirma su RTO, su RPO y sus contactos en cada revisión.
