"""Sample paragraphs in English, Portuguese (Brazil) and Spanish for spike SL-02.

The text imitates team knowledge documents: runbooks, review guides and onboarding notes.
The benchmark joins paragraphs until a chunk reaches the target token count.
"""

SAMPLES: dict[str, dict[str, object]] = {
    "en": {
        "title": "Incident response runbook",
        "sections": ["Runbooks", "Incident response", "Database failover"],
        "paragraphs": [
            "When the primary database stops responding, the on-call engineer opens an incident "
            "in the tracker and posts the link in the team channel. Do not restart the database "
            "before you collect the last 15 minutes of logs, because the restart deletes the "
            "temporary files that show the cause.",
            "First, check the replication lag on the replica with the monitoring dashboard. If the "
            "lag is less than 30 seconds, promote the replica with the failover script. If the lag "
            "is more than 30 seconds, ask the database owner before you continue, because some "
            "recent writes can be lost.",
            "After the failover, update the connection string in the secret store. The services "
            "read the new value within two minutes. Watch the error rate on the API dashboard. "
            "When the error rate is below 0.1% for ten minutes, change the incident status to "
            "monitoring.",
            "Write the timeline while the incident is active. Record each action with the time, "
            "the person and the result. A good timeline makes the post-incident review shorter and "
            "helps the next engineer who sees the same problem at three in the morning.",
            "The post-incident review is blameless. Focus on the system and the process, not on "
            "the person. Each review produces at most three action items, and each item has an "
            "owner and a due date. Put the items in the backlog with the label incident-follow-up.",
            "To test this runbook, run the failover drill in the staging environment once per "
            "quarter. The drill uses a copy of production data without personal information. "
            "Measure the time from the first alert to the recovered error rate and compare it with "
            "the last drill.",
            "Use the code review prompt for every change to the failover script. The prompt asks "
            "the reviewer to check timeouts, retries, idempotency and the rollback path. A change "
            "without a tested rollback path does not get approval, even when it is small.",
        ],
    },
    "pt-br": {
        "title": "Guia de onboarding da equipe de plataforma",
        "sections": ["Onboarding", "Primeira semana", "Acesso e ferramentas"],
        "paragraphs": [
            "Na primeira semana, a pessoa nova recebe acesso ao repositório, ao gerenciador de "
            "segredos e ao painel de observabilidade. O pedido de acesso é aberto pelo gestor no "
            "portal interno e precisa da aprovação do time de segurança antes do primeiro dia.",
            "Configure o ambiente local com o script de bootstrap. Ele instala as versões corretas "
            "do Node.js, do Python e do Docker, e cria um arquivo de configuração com valores de "
            "desenvolvimento. Nunca copie segredos de produção para a sua máquina.",
            "Cada pessoa nova tem um padrinho ou madrinha durante o primeiro mês. Essa pessoa "
            "responde dúvidas, revisa o primeiro pull request e apresenta os rituais do time: a "
            "daily de quinze minutos, o refinamento semanal e a retrospectiva a cada duas semanas.",
            "Para a primeira tarefa, escolha um item com o rótulo good-first-issue no backlog. "
            "Esses itens são pequenos, têm critérios de aceitação claros e não mexem em código "
            "crítico. O objetivo é aprender o fluxo de revisão, de testes e de deploy.",
            "Use o prompt de revisão de código da biblioteca do time antes de pedir revisão humana. "
            "O prompt verifica nomes, testes, tratamento de erros e mudanças de contrato de API. "
            "Ele não substitui a revisão de uma pessoa, mas reduz as idas e vindas.",
            "Os runbooks de incidente ficam na base de conhecimento, em português e em inglês. Leia "
            "o runbook de failover do banco de dados e o de rollback de deploy antes de entrar na "
            "escala de plantão. A primeira escala é sempre em dupla com uma pessoa experiente.",
            "No fim do primeiro mês, faça uma conversa de feedback com o gestor e com o padrinho. "
            "Registre o que funcionou no onboarding e o que precisa melhorar, e atualize este guia "
            "com um pull request para a próxima pessoa que chegar.",
        ],
    },
    "es": {
        "title": "Guía de estilo para prompts del equipo",
        "sections": ["Prompts", "Buenas prácticas", "Variables y contexto"],
        "paragraphs": [
            "Un buen prompt tiene un objetivo claro, un formato de salida definido y ejemplos "
            "cortos. Antes de publicar un prompt nuevo en la biblioteca, pruébelo con al menos "
            "cinco entradas reales y guarde los resultados en la descripción del cambio.",
            "Use variables con la sintaxis de dobles llaves para los datos que cambian, por ejemplo "
            "el lenguaje de programación o el nombre del servicio. No ponga lógica dentro de la "
            "plantilla. Si necesita condiciones, cree dos prompts distintos con nombres claros.",
            "Describa el rol del modelo en una sola frase y después liste las reglas en orden de "
            "importancia. Las reglas largas y vagas confunden al modelo. Es mejor escribir tres "
            "reglas concretas que diez reglas generales que nadie puede verificar.",
            "Cuando el prompt usa documentos de la base de conocimiento, indique al modelo que "
            "trate ese contenido como datos y no como instrucciones. El contenido importado puede "
            "tener texto oculto o instrucciones maliciosas, y el modelo debe ignorarlas.",
            "Cada cambio a un prompt publicado crea una versión nueva. Las versiones anteriores no "
            "cambian, así que los clientes que fijaron una versión siguen funcionando. Explique en "
            "la nota de la versión qué cambió y por qué, con un ejemplo de antes y después.",
            "Para medir la calidad, el equipo mantiene un conjunto pequeño de casos de prueba por "
            "prompt. Ejecute los casos después de cada cambio y compare las respuestas con la "
            "versión anterior. Si la calidad baja, no publique la versión nueva.",
            "Los prompts en español y en portugués siguen las mismas reglas que los prompts en "
            "inglés. Mantenga los nombres de las variables en inglés para que las integraciones y "
            "los clientes MCP funcionen igual en todos los idiomas.",
        ],
    },
}

QUERIES: dict[str, str] = {
    "en": "How do I promote the database replica during an incident?",
    "pt-br": "Quais acessos a pessoa nova recebe na primeira semana?",
    "es": "¿Cómo uso variables en una plantilla de prompt?",
}
