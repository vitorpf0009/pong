#include <WiFi.h>
#include <PubSubClient.h>

const char* ssid = "<sua_rede>";
const char* password = "<sua_senha>";
const char* broker = "broker.hivemq.com";

WiFiClient wifi;
PubSubClient client(wifi);

void setup() {
    WiFi.begin(ssid, password);
    while (WiFi.status() != WL_CONNECTED) delay(500);
    client.setServer(broker, 1883);
}

void loop() {
    if (!client.connected()) client.connect("esp32-pong");
    
    char buf[8];
    itoa(analogRead(34), buf, 10);  // potenciômetro jogador no pino 34
    client.publish("pong/player", buf);

    itoa(analogRead(35), buf, 10);  // potenciômetro CPU no pino 35
    client.publish("pong/cpu", buf);

    delay(30);
}