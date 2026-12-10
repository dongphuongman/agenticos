<!-- source_sha: e29d1bcf462f -->

# Nexa

<p>
  <a href="README.md">English</a> &middot;
  <a href="README.pl.md">Polski</a> &middot;
  <a href="README.de.md">Deutsch</a> &middot;
  <b>Español</b> &middot;
  <a href="README.tr.md">Türkçe</a> &middot;
  <a href="README.vi.md">Tiếng Việt</a>
</p>

Nexa es una plataforma autoalojada de agentes de IA para los compañeros de IA de una empresa. Los miembros crean agentes en el navegador, les dan instrucciones, modelos y herramientas, y los usan en el chat compartido, a través de la API HTTP y en canales de mensajería. Los administradores deciden quién usa cada agente, cuánto puede gastar y qué acciones necesitan la aprobación de una persona.

## Qué es Nexa

Nexa es un despliegue y fork de [AgenticOS](https://github.com/vstorm-co/agenticos), la plataforma de agentes de código abierto que mantiene Vstorm. Sigue las versiones upstream y ahora está sincronizada con AgenticOS 1.118.1. Nexa conserva la arquitectura upstream, añade un pequeño conjunto de funciones propias y ofrece su consola en inglés y vietnamita.

El nombre y el logotipo de AgenticOS pertenecen a sus titulares y no están cubiertos por la licencia. Nexa no es una versión oficial de AgenticOS.

## Despliegue en producción

| | |
|---|---|
| Consola | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Funciones

### De AgenticOS

- **Agentes como especificaciones versionadas.** Las instrucciones, los modelos, las capabilities y los presupuestos se configuran en la consola; se publica una versión y se exporta como YAML.
- **Un agente, todas las superficies.** Chat web, la API HTTP, un widget para sitios web y canales como Slack, Telegram y Google Chat.
- **Conocimiento y skills.** Documentos consultables (RAG con pgvector), archivos de contexto y skills reutilizables.
- **Herramientas.** Conexiones MCP, un sandbox para código y archivos, un navegador real, subagentes y equipos.
- **Gobernanza.** Roles, grupos y permisos sobre recursos, presupuestos, aprobaciones y un registro de auditoría de cada ejecución.
- **Proyectos, workflows, tablas virtuales y páginas publicadas.**

La [documentación de AgenticOS](https://vstorm-co.github.io/agenticos/es/) lo describe todo. Está en inglés, polaco, alemán y español.

### Añadidos de Nexa

- **Git para GitHub.** La capability `github_git` da a un agente `git_clone`, `git_fetch` y `git_push` en su sandbox, en nombre de la persona para la que trabaja. Un agente puede limitarse a los propietarios de GitHub que puede usar, y el token no llega a remotos redirigidos.
- **Nexa Standup.** Un tablero de standup sustituye a la oficina 3D. Muestra paso a paso lo que hace cada ejecución y sus delegados, y puede leer las entradas en voz alta con las voces del navegador.
- **Aplicación de escritorio.** La aplicación de escritorio se compila como `Nexa.app`, abre el tablero de standup en una ventana flotante y te avisa de tus propias aprobaciones, también cuando la ventana está oculta en la bandeja.
- **Agente inicial `@nexa`.** El agente inicial toma su identificador del nombre del despliegue.
- **Las aprobaciones del chat web continúan en el servidor.** Tras una decisión de aprobación, una ejecución del chat web continúa aunque la pestaña del navegador esté cerrada.
- **Listados de ejecuciones más rápidos.** Los listados de ejecuciones omiten el historial aparcado, y hay índices para las claves foráneas de retención y las sumas de presupuesto.
- **Inglés y vietnamita.** La consola se ofrece en inglés y vietnamita.
- **Guía de usuario integrada.** La consola incluye una guía de usuario bilingüe.

## Guía de usuario

Elige **User guide** en el menú de la cuenta, al pie de la barra lateral, o abre `/help` en la consola. La guía está en inglés y vietnamita y sigue el idioma de la consola.

## Desarrollo local

Necesitas Docker, `uv` y `bun`. Desde la raíz del repositorio:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Después abre http://localhost:3000. `make help` enumera el resto de objetivos. Antes de cambiar código, lee [AGENTS.md](AGENTS.md). Para una instalación solo con Docker, consulta la [guía de instalación de AgenticOS](https://vstorm-co.github.io/agenticos/es/install/).

## Despliegue y sincronización con upstream

### Desplegar

Nexa se ejecuta en Coolify con [docker-compose.coolify.yml](docker-compose.coolify.yml). El despliegue se construye desde `main`. Un merge no despliega: un operador inicia cada despliegue manualmente con **Redeploy** en Coolify.

### Sincronizar con upstream

1. Crea una rama desde `main`.
2. Fusiona en ella el `main` upstream de AgenticOS con `git merge`.
3. Resuelve cada conflicto fragmento a fragmento. En los catálogos de mensajes del frontend, conserva las claves de ambos lados.
4. Si Alembic queda con dos heads, añade una migración de fusión.
5. Fusiona el pull request como un commit de merge real, no con squash: `gh pr merge --merge --admin`.

## Contribuir

Los pull requests de funciones apuntan a `main` y se fusionan con squash. Una corrección útil para cualquier despliegue de AgenticOS debería ir también upstream, a `vstorm-co/agenticos`. Las convenciones están en [CONTRIBUTING.md](CONTRIBUTING.es.md).

## Licencia

[Apache License 2.0](LICENSE), como AgenticOS. Consulta [NOTICE](NOTICE) y los [avisos de terceros](THIRD_PARTY_NOTICES.md) para la atribución y los componentes incluidos.
