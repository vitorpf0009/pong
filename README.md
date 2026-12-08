[Uploading Pong-IoT-MQTT-documentacao(1).md…]()
# Pong IoT: jogo conectado com ESP32 e MQTT

**Disciplina:** Sistemas Distribuídos II
**Aluno(a):** _Murilo e Vitor_
**Data:** _09/12/2026_

---

## 1. Introdução

Este trabalho apresenta o **Pong IoT**, protótipo que adapta o videogame Pong ao contexto da Internet das Coisas. A proposta parte do artigo da Eletrogate, *"Criando um videogame Pong com Arduino"*, em que um microcontrolador lê os controles do jogo. No protótipo, a leitura dos controles e a execução do jogo foram separadas: dois **ESP32** leem os controles e publicam os valores em um **broker MQTT**, e uma **página web** recebe esses valores pela rede e os converte em movimento das barras em tempo real.

O resultado é um jogo para **dois jogadores**. Cada jogador dispõe de um controle físico composto por um potenciômetro e um botão. A rotação do potenciômetro move a barra correspondente na tela, e um **buzzer** fornece retorno sonoro. O circuito foi montado em hardware real, em três protoboards, após testes iniciais no simulador Wokwi.

## 2. Propósito do projeto

O propósito é demonstrar, de forma prática e visual, uma aplicação IoT completa baseada em MQTT, abrangendo coleta de dados por sensores, publicação em um broker e consumo dos dados por uma aplicação final.

O Pong foi escolhido porque torna a latência e a fluidez da comunicação perceptíveis: atrasos ou perdas de mensagens aparecem de imediato no movimento da barra. Essa característica permite avaliar a comunicação MQTT de forma direta.

### Objetivos específicos

- Coletar dados dos jogadores com potenciômetros e botões.
- Ler esses dados com dois ESP32.
- Publicar as informações em um broker MQTT.
- Consumir e visualizar os dados em uma página web, em tempo real.
- Fornecer retorno sonoro ao jogo por meio de um buzzer.
- Documentar a arquitetura, os componentes e o funcionamento.

## 3. Visão geral da arquitetura

```
 ┌───────────────────┐
 │ ESP32 nº 1        │
 │ Potenciômetro 1   │──┐
 │ Botão 1           │  │ TCP 1883
 └───────────────────┘  │              ┌─────────────────────┐        ┌───────────────────────┐
                        ├─────────────►│    Broker MQTT      │ WebSock│     Página web        │
 ┌───────────────────┐  │              │  (HiveMQ público)   ├───────►│  HTML + CSS + JS      │
 │ ESP32 nº 2        │  │              │                     │  8000  │  MQTT.js + Canvas     │
 │ Potenciômetro 2   │──┘              │  pong/player        │        │  (jogo Pong)          │
 │ Botão 2 + Buzzer  │                 │  pong/cpu           │        └───────────────────────┘
 └───────────────────┘                 └─────────────────────┘
```



Os ESP32 atuam como **publicadores** (*publishers*) e a página web como **assinante** (*subscriber*). Não há comunicação direta entre eles: toda a troca de mensagens passa pelo broker, o que mantém as partes independentes. Como cada jogador possui um microcontrolador próprio, o sistema é distribuído: dois nós físicos independentes alimentam a mesma aplicação.

## 4. Componentes utilizados

| Componente                  | Qtd. | Função no projeto                                                                        |
| --------------------------- | ---- | ---------------------------------------------------------------------------------------- |
| **ESP32 (DevKit)**          | 2    | Microcontroladores com Wi-Fi. Leem os controles e publicam no broker.                    |
| **Potenciômetro**           | 2    | Sensores analógicos. Cada um controla o movimento da barra de um jogador.                |
| **Botão (push button)**     | 2    | Entrada digital, um por jogador (início ou reinício da partida). **[CONFIRMAR função]**  |
| **Buzzer**                  | 1    | Retorno sonoro do jogo (rebatida ou ponto). **[CONFIRMAR função]**                       |
| **Protoboard**              | 3    | Montagem do circuito sem solda: uma para cada ESP32 com seus componentes e uma de apoio. |
| **Jumpers**                 | —    | Ligações entre os componentes.                                                           |
| **Wokwi**                   | —    | Simulador online usado nos testes iniciais, anteriores à montagem física.                |
| **Protocolo MQTT**          | —    | Protocolo leve de publicação e assinatura, adequado a IoT.                               |
| **Broker HiveMQ (público)** | —    | Recebe as mensagens dos ESP32 e as entrega à página web.                                 |
| **Biblioteca PubSubClient** | —    | Cliente MQTT utilizado nos ESP32.                                                        |
| **MQTT.js**                 | —    | Cliente MQTT utilizado no navegador, por WebSocket.                                      |
| **HTML, CSS e JavaScript**  | —    | Interface e lógica do jogo, desenhado em `<canvas>`.                                     |

### 4.1 Ligações do circuito

Cada potenciômetro possui três pinos: alimentação, terra e sinal (pino central). Os botões são ligados entre um pino de entrada digital e o GND, com resistor *pull-up* interno habilitado (`INPUT_PULLUP`). O buzzer é ligado a um pino de saída digital e ao GND.

**ESP32 nº 1 (Jogador 1)**

| Componente      | Ligação              | Pino do ESP32           |
| --------------- | -------------------- | ----------------------- |
| Potenciômetro 1 | VCC → 3V3, GND → GND | **GPIO 34** (sinal)     |
| Botão 1         | Um terminal ao GND   | **GPIO __** [CONFIRMAR] |

**ESP32 nº 2 (Jogador 2)**

| Componente      | Ligação                           | Pino do ESP32           |
| --------------- | --------------------------------- | ----------------------- |
| Potenciômetro 2 | VCC → 3V3, GND → GND              | **GPIO 35** (sinal)     |
| Botão 2         | Um terminal ao GND                | **GPIO __** [CONFIRMAR] |
| Buzzer          | Positivo ao GPIO, negativo ao GND | **GPIO __** [CONFIRMAR] |

Os pinos 34 e 35 foram escolhidos por pertencerem ao **ADC1** do ESP32, que, ao contrário do ADC2, permanece utilizável com o Wi-Fi ativo. Por serem pinos exclusivamente de entrada, são adequados à leitura dos potenciômetros.

## 5. Comunicação MQTT

### 5.1 Tópicos

| Tópico        | Origem → Destino    | Conteúdo                            |
| ------------- | ------------------- | ----------------------------------- |
| `pong/player` | ESP32 nº 1 → Página | Valor do potenciômetro 1 (0 a 4095) |
| `pong/cpu`    | ESP32 nº 2 → Página | Valor do potenciômetro 2 (0 a 4095) |



O valor corresponde à leitura bruta do conversor analógico-digital (ADC) de 12 bits do ESP32, enviada como texto. Por exemplo, `"2048"` indica o potenciômetro na posição central.

### 5.2 Conexões com o broker

Os ESP32 e o navegador utilizam portas diferentes do mesmo broker. Cada ESP32 se conecta com um **client ID próprio**, pois o broker encerra a conexão anterior quando recebe duas conexões com o mesmo identificador.

| Cliente           | Transporte | Endereço                           |
| ----------------- | ---------- | ---------------------------------- |
| ESP32 nº 1 e nº 2 | TCP        | `broker.hivemq.com:1883`           |
| Página web        | WebSocket  | `ws://broker.hivemq.com:8000/mqtt` |

Navegadores não abrem conexões TCP diretas; por esse motivo, a página usa MQTT sobre **WebSocket**.

### 5.3 Qualidade de serviço

As mensagens utilizam **QoS 0** (entrega sem confirmação). A escolha é adequada ao projeto, pois as leituras são enviadas dezenas de vezes por segundo e a perda de uma mensagem é corrigida pela seguinte, que traz a posição atualizada.

## 6. Organização dos arquivos

```
pong-iot/
├── esp32/
│   ├── jogador1/
│   │   └── jogador1.ino  # ESP32 nº 1: potenciômetro 1 + botão 1, publica no broker
│   ├── jogador2/
│   │   └── jogador2.ino  # ESP32 nº 2: potenciômetro 2 + botão 2 + buzzer
│   ├── diagram.json      # circuito do Wokwi (simulação inicial)
│   └── libraries.txt     # dependência do Wokwi (PubSubClient)
└── web/
    ├── index.html        # estrutura da página
    ├── style.css         # aparência
    └── script.js         # lógica do jogo e cliente MQTT
```

> **[CONFIRMAR]** Nomes de pastas e arquivos conforme o repositório.

## 7. Funcionamento

### 7.1 Lado dos ESP32

Os dois ESP32 executam a mesma lógica básica, cada um com o seu controle:

1. **Inicialização:** configura o ADC para 12 bits (valores de 0 a 4095), os pinos do botão e do buzzer, e estabelece conexão com o Wi-Fi e com o broker.
2. **Leitura:** a cada 20 ms (50 vezes por segundo), lê o potenciômetro. Para reduzir o ruído do ADC, cada valor é a **média de 4 leituras**.
3. **Publicação condicional:** o valor só é publicado quando varia em pelo menos 8 unidades em relação ao último envio, o que reduz o tráfego sem prejudicar a resposta. Há também um **reenvio a cada 1 segundo** (*heartbeat*), que garante o recebimento do valor atual por uma página recém-conectada.
4. **Botão:** o estado é lido com *debounce* (filtro de repique), de modo que um único acionamento não seja contado várias vezes. **[CONFIRMAR função]**
5. **Buzzer:** emite um sinal sonoro curto nos eventos do jogo. **[CONFIRMAR evento e origem do comando]**
6. **Reconexão:** em caso de queda da conexão com o broker, o ESP32 tenta reconectar automaticamente. O método `client.loop()` mantém a conexão ativa.

### 7.2 Lado da página web (`script.js`)

1. **Conexão:** ao acionar **Conectar**, a página abre uma conexão WebSocket com o broker, por meio do MQTT.js, e assina os tópicos `pong/player` e `pong/cpu`.
2. **Normalização:** cada valor recebido (0 a 4095) é convertido em uma fração entre 0 e 1.
3. **Posição da barra:** a fração define a posição vertical da barra, sendo 0 o topo da área de jogo e 1 a base.
4. **Suavização:** para manter o movimento fluido com mensagens em intervalos irregulares, a barra se aproxima gradualmente da posição-alvo (parâmetro `SMOOTHING`), com velocidade máxima limitada (`MAX_PADDLE_SPEED`).
5. **Jogo:** a bola se move continuamente e rebate nas bordas superior e inferior e nas barras, com aumento de 5% de velocidade a cada rebatida. O jogador que deixa a bola passar concede um ponto ao adversário. Vence quem atingir **5 pontos** primeiro.
6. **Monitoramento IoT:** o painel abaixo do jogo exibe o estado da conexão MQTT e a posição atual de cada potenciômetro em porcentagem.

### 7.3 Modos de funcionamento

| Situação                                  | Jogador 1            | Jogador 2       |
| ----------------------------------------- | -------------------- | --------------- |
| Página conectada e os dois ESP32 enviando | Potenciômetro 1      | Potenciômetro 2 |
| Sem dados dos ESP32                       | Teclado (W/S ou ↑/↓) | CPU automática  |

O modo alternativo permite testar o jogo sem o circuito.

## 8. Execução do protótipo

### 8.1 Montagem física

1. Montagem do circuito de cada ESP32 em sua protoboard, conforme a seção 4.1.
2. Gravação do código de cada jogador no respectivo ESP32, com configuração do Wi-Fi e de um client ID distinto para cada placa.
3. Alimentação dos dois ESP32 por USB ou fonte externa.

### 8.2 Simulação no Wokwi

https://wokwi.com/projects/482613960765990913

### 8.3 Página web

1. Abertura do `index.html` no navegador.
2. Acionamento de **Conectar** (a URL padrão do broker já vem preenchida). O estado deve mudar para **Conectado**.
3. Acionamento de **Iniciar jogo** e rotação dos potenciômetros para mover as barras.

### 8.4 Verificação do broker (opcional)

A publicação dos ESP32 pode ser conferida no cliente web do HiveMQ, assinando o tópico `pong/#`. Os valores devem aparecer ao girar os potenciômetros.

## 9. Dificuldades encontradas e soluções

| Problema                                                                   | Solução                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Movimento da barra em "degraus", com aparência de travamento.              | Suavização do movimento na página e envio mais frequente no ESP32 (20 ms, com média de leituras). |
| Velocidade excessiva da barra após a suavização.                           | Ajuste do fator de suavização e limite de velocidade máxima da barra.                             |
| Lentidão do simulador ao imprimir dados no Serial a cada envio.            | Remoção dos `Serial.print` do laço principal.                                                     |
| Ausência de dados na página em algumas redes ou quando hospedada em https. | Uso da URL segura `wss://broker.hivemq.com:8884/mqtt` no campo do broker.                         |
| Desconexão de um ESP32 ao conectar o outro ao mesmo broker.                | Uso de um client ID distinto em cada ESP32.                                                       |

## 10. Limitações e melhorias futuras

### 10.1 Limitações

- O broker público do HiveMQ não exige autenticação, e os tópicos `pong/player` e `pong/cpu` são genéricos. Terceiros podem publicar nos mesmos tópicos e interferir no jogo.
- O funcionamento depende da qualidade da rede Wi-Fi e da conexão com a internet, pois o broker é externo à rede local.
- Com QoS 0, não há garantia de entrega de cada mensagem individual.
- A fiação em protoboard está sujeita a mau contato, que pode introduzir ruído na leitura dos potenciômetros.

### 10.2 Melhorias futuras

- Uso de prefixo de tópico exclusivo (por exemplo, `ifsul/<nome>/pong/player`) ou de broker próprio com autenticação e TLS.
- Substituição dos potenciômetros por joystick e migração do circuito para placa soldada ou PCB.
- Publicação do estado de conexão de cada ESP32 (*Last Will*), para que a página indique se o controle está online.
- Envio do placar de volta aos ESP32, com exibição em display ou LEDs.

## 11. Conclusão

O projeto atende aos requisitos da proposta: apresenta finalidade definida (jogo controlado por sensores via rede), utiliza dois ESP32 para coletar dados de sensores e botões, publica essas informações em um broker MQTT e as consome em uma página web com visualização em tempo real e retorno sonoro por buzzer. A montagem em três protoboards validou o funcionamento fora do simulador. A separação entre publicadores, broker e assinante evidencia as características do MQTT: comunicação leve, desacoplada e adequada a dados de variação rápida.

## 12. Referências

- ELETROGATE. *Criando um videogame Pong com Arduino*. Disponível em: <https://blog.eletrogate.com>.
- HIVEMQ. *Public MQTT Broker*. Disponível em: <https://www.hivemq.com/mqtt/public-mqtt-broker/>.
- WOKWI. *ESP32 Simulator*. Disponível em: <https://wokwi.com>.
- MQTT.js. Disponível em: <https://github.com/mqttjs/MQTT.js>.
- PubSubClient (Arduino Client for MQTT). Disponível em: <https://github.com/knolleary/pubsubclient>.
