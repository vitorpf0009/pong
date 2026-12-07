[Pong-IoT-MQTT-documentacao.md](https://github.com/user-attachments/files/35984668/Pong-IoT-MQTT-documentacao.md)
# Pong IoT: jogo conectado com ESP32 e MQTT

**Disciplina:** Sistemas Distribuídos II
**Aluno(a):** _Murilo e Vitor_
**Data:** _09/12/2026_

---

## 1. Introdução

Este trabalho apresenta o **Pong IoT**, um protótipo que adapta o clássico videogame Pong para o contexto da Internet das Coisas. A ideia parte do artigo da Eletrogate, *"Criando um videogame Pong com Arduino"*, que usa um microcontrolador para ler os controles do jogo. Em vez de ligar o controle diretamente ao jogo, eu separei as duas partes: um **ESP32** lê os sensores e os publica em um **broker MQTT**, e uma **página web** recebe esses dados pela rede e usa os valores para mover as barras do jogo em tempo real.

O resultado é um jogo para **dois jogadores**, cada um com um potenciômetro como controle. Girar o potenciômetro move a barra correspondente na tela.

## 2. Propósito do projeto

O propósito é demonstrar, de forma prática e visual, o funcionamento de uma aplicação IoT completa baseada em MQTT: coleta de dados por sensores, publicação em um broker e consumo desses dados por uma aplicação final.

Escolhi o Pong porque ele deixa a latência e a fluidez da comunicação **visíveis**. Se o dado demora ou chega com falhas, isso aparece imediatamente no movimento da barra. Isso torna o jogo uma boa forma de avaliar na prática a comunicação MQTT.

### Objetivos específicos

- Utilizar sensores (potenciômetros) para coletar dados analógicos.
- Ler esses dados com um ESP32.
- Enviar as informações para um broker MQTT.
- Consumir e visualizar os dados em uma página web, em tempo real.
- Documentar a arquitetura, os componentes e o funcionamento.

## 3. Visão geral da arquitetura

```
 ┌───────────────┐        ┌─────────────────────────┐        ┌───────────────────────┐
 │ Potenciômetro │        │          ESP32          │        │     Broker MQTT       │
 │ 1 (Jogador 1) ├──34───►│                         │        │   (HiveMQ público)    │
 │               │        │  lê o ADC e publica     ├─TCP───►│                       │
 │ Potenciômetro │        │  via PubSubClient       │ 1883   │   pong/player         │
 │ 2 (Jogador 2) ├──35───►│                         │        │   pong/cpu            │
 └───────────────┘        └─────────────────────────┘        └───────────┬───────────┘
                                                                         │ WebSocket
                                                                         │ (porta 8000)
                                                             ┌───────────▼───────────┐
                                                             │     Página web        │
                                                             │  HTML + CSS + JS      │
                                                             │  MQTT.js + Canvas     │
                                                             │  (jogo Pong)          │
                                                             └───────────────────────┘
```

O ESP32 é o **publicador** (publisher) e a página web é a **assinante** (subscriber). Eles não se comunicam diretamente. Toda a troca de mensagens passa pelo broker, o que torna as duas pontas independentes uma da outra.

## 4. Componentes utilizados

| Componente                  | Função no projeto                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| **ESP32 (DevKit C)**        | Microcontrolador com Wi-Fi. Lê os sensores e publica no broker.                          |
| **2 potenciômetros**        | Sensores analógicos. Cada um é o controle de um jogador.                                 |
| **Wokwi**                   | Simulador online usado para montar e testar o circuito, sem depender do hardware físico. |
| **Protocolo MQTT**          | Protocolo leve de publicação/assinatura, próprio para IoT.                               |
| **Broker HiveMQ (público)** | Recebe as mensagens do ESP32 e as entrega à página web.                                  |
| **Biblioteca PubSubClient** | Cliente MQTT usado no ESP32.                                                             |
| **MQTT.js**                 | Cliente MQTT usado no navegador, via WebSocket.                                          |
| **HTML, CSS e JavaScript**  | Interface e lógica do jogo, desenhado em `<canvas>`.                                     |

### 4.1 Ligações do circuito

Cada potenciômetro tem três pinos: alimentação, terra e o sinal (pino central).

| Potenciômetro               | VCC | GND | Sinal (SIG) |
| --------------------------- | --- | --- | ----------- |
| Potenciômetro 1 (Jogador 1) | 3V3 | GND | **GPIO 34** |
| Potenciômetro 2 (Jogador 2) | 3V3 | GND | **GPIO 35** |

Usei os pinos 34 e 35 porque pertencem ao **ADC1** do ESP32. Diferentemente do ADC2, o ADC1 pode ser usado normalmente enquanto o Wi-Fi está ativo.

## 5. Comunicação MQTT

### 5.1 Tópicos

| Tópico        | Origem → Destino   | Conteúdo                            |
| ------------- | ------------------ | ----------------------------------- |
| `pong/player` | ESP32 → Página web | Valor do potenciômetro 1 (0 a 4095) |
| `pong/cpu`    | ESP32 → Página web | Valor do potenciômetro 2 (0 a 4095) |

O valor é a leitura bruta do conversor analógico-digital (ADC) de 12 bits do ESP32, enviada como texto, por exemplo `"2048"` para o potenciômetro na posição central.

### 5.2 Conexões com o broker

O ESP32 e o navegador usam portas diferentes do mesmo broker:

| Cliente    | Transporte | Endereço                           |
| ---------- | ---------- | ---------------------------------- |
| ESP32      | TCP        | `broker.hivemq.com:1883`           |
| Página web | WebSocket  | `ws://broker.hivemq.com:8000/mqtt` |

Navegadores não abrem conexões TCP puras, por isso a página usa MQTT sobre **WebSocket**.

### 5.3 Qualidade de serviço

As mensagens usam **QoS 0** (envio sem confirmação). Para este projeto isso é adequado: as leituras são enviadas dezenas de vezes por segundo, e perder uma delas não é um problema, porque a seguinte chega logo depois com a posição atualizada.

## 6. Organização dos arquivos

```
pong-iot/
├── esp32/
│   ├── sketch.ino        # código do ESP32 (leitura dos sensores + publicação MQTT)
│   ├── diagram.json      # circuito do Wokwi (ESP32 + 2 potenciômetros)
│   └── libraries.txt     # dependência do Wokwi (PubSubClient)
└── web/
    ├── index.html        # estrutura da página
    ├── style.css         # aparência
    └── script.js         # lógica do jogo e cliente MQTT
```

## 7. Funcionamento detalhado

### 7.1 Lado do ESP32 (`sketch.ino`)

1. **Inicialização:** configura o ADC para 12 bits (valores de 0 a 4095), conecta ao Wi-Fi e ao broker.
2. **Leitura:** a cada 20 ms (50 vezes por segundo), lê cada potenciômetro. Para reduzir o ruído do ADC, cada valor é a **média de 4 leituras**.
3. **Publicação inteligente:** o valor só é publicado se mudou o suficiente em relação ao último envio (variação mínima de 8 unidades). Isso reduz o tráfego sem prejudicar a resposta. Além disso, há um **reenvio a cada 1 segundo** (*heartbeat*), para que a página receba o valor atual assim que se conectar.
4. **Reconexão:** se a conexão com o broker cair, o ESP32 tenta reconectar sozinho. O método `client.loop()` mantém a conexão ativa.

### 7.2 Lado da página web (`script.js`)

1. **Conexão:** ao clicar em **Conectar**, a página abre uma conexão WebSocket com o broker usando o MQTT.js e assina os tópicos `pong/player` e `pong/cpu`.
2. **Normalização:** cada valor recebido (0 a 4095) é convertido para uma fração entre 0 e 1.
3. **Posição da barra:** a fração define a posição vertical da barra: 0 é o topo da área de jogo e 1 é a base.
4. **Suavização:** para que o movimento seja fluido mesmo com mensagens em intervalos irregulares, a barra não salta diretamente para a nova posição. Ela se aproxima do alvo de forma gradual (parâmetro `SMOOTHING`), com uma velocidade máxima limitada (`MAX_PADDLE_SPEED`).
5. **Jogo:** a bola se move continuamente e rebate nas bordas superior e inferior e nas barras, ganhando 5% de velocidade a cada rebatida. Quem deixa a bola passar dá um ponto ao adversário. Vence quem fizer **5 pontos** primeiro.
6. **Monitoramento IoT:** o painel abaixo do jogo mostra o estado da conexão MQTT e a posição atual de cada potenciômetro em porcentagem.

### 7.3 Modos de funcionamento

| Situação                          | Jogador 1            | Jogador 2       |
| --------------------------------- | -------------------- | --------------- |
| Página conectada e ESP32 enviando | Potenciômetro 1      | Potenciômetro 2 |
| Sem dados do ESP32                | Teclado (W/S ou ↑/↓) | CPU automática  |

Esse modo alternativo permite testar o jogo mesmo sem o circuito.

## 8. Como executar

### 8.1 ESP32 no Wokwi

1. Acessar wokwi.com e criar um projeto **ESP32**.
2. Colar o conteúdo de `sketch.ino` e de `diagram.json` nas abas correspondentes.
3. Adicionar a biblioteca **PubSubClient** em `libraries.txt`.
4. Clicar em **Play**. O Serial Monitor deve mostrar a conexão com o Wi-Fi e com o broker.

### 8.2 Página web

1. Abrir o `index.html` no navegador.
2. Clicar em **Conectar** (a URL padrão do broker já vem preenchida). O estado deve mudar para **Conectado**.
3. Clicar em **Iniciar jogo** e girar os potenciômetros no simulador para mover as barras.

### 8.3 Verificação do broker (opcional)

Para conferir que o ESP32 está publicando, é possível usar o cliente web do HiveMQ e assinar o tópico `pong/#`. Os valores devem aparecer ao girar os potenciômetros.

## 9. Dificuldades encontradas e soluções

| Problema                                                                  | Solução                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A barra se movia em "degraus" e parecia travada.                          | Suavização do movimento na página e envio mais frequente no ESP32 (20 ms, com média de leituras). |
| Depois da suavização, a barra ficou rápida demais.                        | Ajuste do fator de suavização e limite de velocidade máxima da barra.                             |
| O simulador ficava lento ao imprimir dados no Serial a cada envio.        | Remoção dos `Serial.print` de dentro do laço principal.                                           |
| A página não recebia dados em algumas redes ou quando hospedada em https. | Uso da URL segura `wss://broker.hivemq.com:8884/mqtt` no campo do broker.                         |

## 10. Limitações e melhorias futuras

**Limitações**

- O broker público do HiveMQ **não exige autenticação**, e os tópicos `pong/player` e `pong/cpu` são genéricos. Outras pessoas poderiam publicar nos mesmos tópicos e interferir no jogo.
- O protótipo foi validado no **simulador Wokwi**, onde a velocidade da simulação e a latência da rede podem variar.
- Com QoS 0, não há garantia de entrega de cada mensagem individual.

**Melhorias possíveis**

- Usar um prefixo de tópico exclusivo (por exemplo, `ifsul/<nome>/pong/player`) ou um broker próprio com autenticação e TLS.
- Substituir um dos potenciômetros por joystick ou botões e adicionar um botão físico de início.
- Publicar o estado da conexão do ESP32 (Last Will) para a página indicar se o controle está online.
- Enviar o placar de volta ao ESP32 e exibi-lo em um display ou LEDs.

## 11. Conclusão

O projeto atende aos requisitos da proposta: tem uma finalidade clara (um jogo controlado por sensores via rede), usa um ESP32 para coletar dados de sensores, envia essas informações a um broker MQTT e as consome em uma página web que as visualiza em tempo real. A separação entre publicador, broker e assinante mostra na prática as vantagens do MQTT: comunicação leve, desacoplada e adequada a dados que mudam rapidamente.

## 12. Referências

- ELETROGATE. *Criando um videogame Pong com Arduino*. Disponível em: <https://blog.eletrogate.com>.
- HIVEMQ. *Public MQTT Broker*. Disponível em: <https://www.hivemq.com/mqtt/public-mqtt-broker/>.
- WOKWI. *ESP32 Simulator*. Disponível em: <https://wokwi.com>.
- MQTT.js. Disponível em: <https://github.com/mqttjs/MQTT.js>.
- PubSubClient (Arduino Client for MQTT). Disponível em: <https://github.com/knolleary/pubsubclient>.
