# 1z10 — Local Quiz Show Server

> A local web server recreating the Polish TV quiz show *"Jeden z dziesięciu"*. Run it on your laptop, friends join from their phones, you play.

A Spring Boot app built solo over a weekend to spice up game nights with friends. Hosts a local game server with three browser views (admin / TV / participant), four game modes from the original show, and works over local Wi-Fi from any device with a browser.

![Demo](docs/demo.gif)

## How it works

Three browser views connect to one running server:

- **Admin** (`/admin`) — game master controls. Creates sessions, picks the mode, awards points, adds/removes hearts, advances rounds.
- **TV** (`/tv`) — the shared "TV screen" displayed to everyone in the room. Shows the current participant, the active mode, scoreboard, reactions.
- **Participant** (`/uczestnik`) — opened on each player's phone. Lets them buzz, answer, pick chain targets.

## Game modes

Faithful to the original four-round structure of *Jeden z Dziesięciu*:

1. **Szybka piłka** — quick-fire rapid round
2. **Kto pierwszy ten lepszy** — buzzer round (first to press answers)
3. **Łańcuszek** — chain round (current player picks the next opponent)
4. **Finał** — top three face off in the finale

## Running it

Requires **Java 17+**. Maven isn't strictly required — the project ships with a Maven wrapper.

From the project root:

```bash
./mvnw spring-boot:run
```

The server starts on **port 8080** and binds to all network interfaces (`server.address=0.0.0.0`), so any device on the same Wi-Fi can reach it.

### On the host machine

Open in a browser:

- Admin panel: `http://localhost:8080/admin`
- TV screen: `http://localhost:8080/tv`

### On guests' phones (same Wi-Fi)

1. On the host machine, find its local IP:
   - **macOS / Linux:** `ifconfig | grep "inet " | grep -v 127.0.0.1`
   - **Windows:** `ipconfig` (look for IPv4 Address)
2. On each phone, in any browser, open: `http://<host-ip>:8080/uczestnik`
   (e.g. `http://192.168.1.42:8080/uczestnik`)
3. Enter name, join the session

> All devices must be on the **same local Wi-Fi**. Mobile data won't reach the host.

## Tech

- **Backend:** Java 17, Spring Boot 4 (Web + Thymeleaf)
- **Frontend:** vanilla HTML, CSS, JavaScript
- **Build:** Maven (wrapper included)

## A note on this project

Built solo for fun — a weekend hack to make game nights with friends a bit more chaotic. Also my first real touch with web frontend (HTML / CSS / JS); the Java side was familiar ground.

## Credits

Reaction GIFs sourced from [Giphy](https://giphy.com) for non-commercial fun use.

Game format inspired by [*Jeden z Dziesięciu*](https://en.wikipedia.org/wiki/Jeden_z_dziesi%C4%99ciu), a Polish TV quiz show running since 1994.
