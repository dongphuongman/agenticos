---
source_sha: "052dbd8c22ad"
---

# Ejecutar los sandboxes en una máquina propia { #run-sandboxes-on-their-own-machine }

Los comandos de los agentes se ejecutan en contenedores que inicia `sandboxd`. Por
defecto se ejecuta en el mismo host que la API, y cada sesión puede usar hasta
2 GB de memoria mientras compila. Un host que también ejecuta la base de datos, la
API y otras aplicaciones solo admite unas pocas sesiones a la vez.

Puedes llevar ese trabajo a una máquina propia. La API y la base de datos se quedan
donde están, y la máquina nueva solo ejecuta código. También puedes conservar el
sandbox local: cada agente elige su conexión.

## Qué necesitas { #what-you-need }

- Una máquina Linux con Docker y Docker Compose. Para varios proyectos que compilan
  a la vez, 4 núcleos y 8 GB de memoria son un buen punto de partida.
- Un nombre DNS que apunte a ella, por ejemplo `sandbox.example.com`.
- Los puertos 80 y 443 abiertos a internet, para que se pueda emitir el
  certificado.
- La URL pública de la API del despliegue, accesible desde esa máquina.

## Preparar la máquina { #set-up-the-machine }

1. Copia `docker-compose.sandbox-host.yml`, `sandbox-host.env.example` y el
   directorio `docker/browser-egress/` del repositorio a la máquina.
2. Crea el directorio de los workspaces:

    ```bash
    sudo mkdir -p /var/lib/agenticos/sandbox-workspaces
    ```

3. Copia `sandbox-host.env.example` a `.env` y complétalo:
    - `SANDBOX_DOMAIN`: el nombre DNS de la máquina.
    - `API_URL`: la URL pública de la API del despliegue.
    - `SANDBOXD_TOKEN`: un valor nuevo de `openssl rand -hex 32`. No reutilices el
      token de otro sandbox.
    - `DOCKER_GID`: la salida de `stat -c %g /var/run/docker.sock`.
    - `SANDBOX_MAX_SESSIONS`: aproximadamente una sesión por cada 2 GB de memoria
      libre.
4. Inícialo:

    ```bash
    docker compose -f docker-compose.sandbox-host.yml up -d
    ```

    El primer inicio construye los entornos, lo que puede tardar varios minutos.

`sandboxd` no publica ningún puerto propio. Solo escucha Caddy, en 80 y 443, y es
quien obtiene el certificado para `SANDBOX_DOMAIN`.

!!! warning
    El token ejecuta comandos en esta máquina. Guárdalo en el vault del despliegue
    y en el archivo `.env` de la máquina, y en ningún otro sitio.

## Registrar la conexión { #register-the-connection }

1. En la consola, abre **Connections → Sandboxes** y añade una conexión.
2. Elige `docker`, escribe `https://` seguido de `SANDBOX_DOMAIN` y guarda
   `SANDBOXD_TOKEN` como su credencial.
3. El formulario comprueba el host antes de guardar. Informa de un host
   inaccesible, un token rechazado o un host que no permite ningún entorno.

## Elegir dónde se ejecuta cada agente { #choose-where-each-agent-runs }

El sandbox local y la máquina nueva pueden funcionar a la vez:

- **Un agente en la máquina nueva:** en la capability Sandbox del agente, elige la
  conexión nueva en **Sandbox connection** y publica.
- **Todos los agentes sin elección propia:** haz que la conexión nueva sea la
  predeterminada de la organización. Los agentes que nombran una conexión la
  conservan.
- **Conservar ambos:** deja la conexión local como predeterminada y mueve solo los
  agentes que compilan proyectos grandes.

El workspace existente de una conversación se queda en el host donde se abrió.
Inicia una conversación nueva para usar el otro host. Los archivos antiguos siguen
donde estaban.

## Archivos del proyecto en vivo { #live-project-files }

`docker-compose.sandbox-host.yml` activa los archivos del proyecto en vivo. La
máquina llega a la API del despliegue en `API_URL`, como cualquier cliente. Una
conversación de proyecto en esta conexión tiene su proyecto en `$PROJECT_DIR`.

## Ver también { #see-also }

- [El sandbox](../sandbox.md) explica sesiones, entornos y aislamiento.
- [Configuración](../configuration.md#running-the-service-on-another-host)
  indica qué necesita un host remoto.
- [Escalado](../scaling.md) trata los demás servicios que se pueden mover.
