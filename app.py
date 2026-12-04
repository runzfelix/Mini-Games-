import os
import time
import random
import subprocess
from PIL import Image, ImageDraw, ImageFont
from flask import Flask, render_template_string, request
from flask_socketio import SocketIO, emit

app = Flask(__name__)
app.config['SECRET_KEY'] = 'arena_hd_secret'
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="eventlet")

WIDTH, HEIGHT = 1280, 720
FPS = 25

state = {
    "players": {},
    "status": "WAITING",
    "game": None,
    "game_data": {},
    "winner": None
}

GAMES = ["REAKTION", "SSP", "KLICKER"]

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
font_large = ImageFont.truetype(FONT_PATH, 64)
font_medium = ImageFont.truetype(FONT_PATH, 40)
font_small = ImageFont.truetype(FONT_PATH, 26)

def draw_centered_text(draw, text, y, font, fill):
    bbox = draw.textbbox((0, 0), text, font=font)
    text_width = bbox[2] - bbox[0]
    x = (WIDTH - text_width) // 2
    draw.text((x, y), text, font=font, fill=fill)

def render_frame():
    bg_color = (15, 23, 42)
    if state["status"] == "PLAYING" and state["game"] == "REAKTION" and state["game_data"].get("go"):
        bg_color = (22, 163, 74)

    img = Image.new("RGB", (WIDTH, HEIGHT), bg_color)
    draw = ImageDraw.Draw(img)

    draw.rectangle([0, 0, WIDTH, 110], fill=(30, 41, 59))
    draw.line([0, 110, WIDTH, 110], fill=(56, 189, 248), width=4)

    p1 = next((p for p in state["players"].values() if p["slot"] == 1), None)
    p2 = next((p for p in state["players"].values() if p["slot"] == 2), None)

    p1_text = f"{p1['name']}  [{p1['score']}]" if p1 else "Freier Platz 1"
    p2_text = f"[{p2['score']}]  {p2['name']}" if p2 else "[0]  Freier Platz 2"

    draw.text((40, 32), p1_text, font=font_medium, fill=(56, 189, 248))
    draw_centered_text(draw, "VS", 35, font_small, (148, 163, 184))

    bbox_p2 = draw.textbbox((0, 0), p2_text, font=font_medium)
    draw.text((WIDTH - 40 - (bbox_p2[2] - bbox_p2[0]), 32), p2_text, font=font_medium, fill=(244, 63, 94))

    if state["status"] == "WAITING":
        draw_centered_text(draw, "1VS1 MINIGAME ARENA", 240, font_medium, (250, 204, 21))
        draw_centered_text(draw, "Tritt jetzt über den Link im Chat bei!", 340, font_large, (255, 255, 255))
    elif state["status"] == "GAME_OVER":
        draw_centered_text(draw, "CHAMPION DER ARENA", 230, font_medium, (250, 204, 21))
        draw_centered_text(draw, f"{state['winner']} GEWINNT!", 330, font_large, (74, 222, 128))
    else:
        draw_centered_text(draw, f"SPIEL: {state['game']}", 210, font_medium, (250, 204, 21))
        info = state["game_data"].get("info", "")
        draw_centered_text(draw, info, 320, font_large, (255, 255, 255))

        if state["game"] == "KLICKER" and "clicks" in state["game_data"]:
            c1 = state["game_data"]["clicks"].get(1, 0)
            c2 = state["game_data"]["clicks"].get(2, 0)
            draw_centered_text(draw, f"{c1}   :   {c2}", 440, font_large, (56, 189, 248))

    draw.rectangle([0, HEIGHT - 60, WIDTH, HEIGHT], fill=(30, 41, 59))
    draw_centered_text(draw, "First to 5 Punkte gewinnt die Arena!", HEIGHT - 45, font_small, (148, 163, 184))

    return img.tobytes()

def stream_loop():
    twitch_key = os.environ.get("TWITCH_KEY", "").strip()
    if not twitch_key:
        print("WARNUNG: Kein TWITCH_KEY gefunden!")
        return

    rtmp_url = f"rtmp://live.twitch.tv/app/{twitch_key}"
    cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS),
        "-i", "-",
        "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
        "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency",
        "-b:v", "3000k", "-maxrate", "3000k", "-bufsize", "6000k",
        "-pix_fmt", "yuv420p", "-g", str(FPS * 2),
        "-c:a", "aac", "-b:a", "128k",
        "-f", "flv", rtmp_url
    ]

    while True:
        try:
            proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
            frame_time = 1.0 / FPS
            while True:
                start = time.time()
                frame_bytes = render_frame()
                proc.stdin.write(frame_bytes)
                proc.stdin.flush()
                elapsed = time.time() - start
                if elapsed < frame_time:
                    socketio.sleep(frame_time - elapsed)
        except Exception as e:
            print("Stream-Neustart nach Fehler:", e)
            socketio.sleep(3)
          def reset_arena():
    state["players"] = {}
    state["status"] = "WAITING"
    state["game"] = None
    state["game_data"] = {}
    state["winner"] = None
    broadcast_state()

def broadcast_state():
    socketio.emit("state_update", {
        "status": state["status"],
        "game": state["game"],
        "game_data": state["game_data"]
    })

def start_next_round():
    if len(state["players"]) < 2:
        reset_arena()
        return

    for p in state["players"].values():
        if p["score"] >= 5:
            state["status"] = "GAME_OVER"
            state["winner"] = p["name"]
            broadcast_state()
            socketio.sleep(10)
            reset_arena()
            return

    state["status"] = "COUNTDOWN"
    state["game"] = random.choice(GAMES)
    state["game_data"] = {"info": "Macht euch bereit!"}
    broadcast_state()
    socketio.sleep(3)

    if len(state["players"]) < 2:
        reset_arena()
        return

    state["status"] = "PLAYING"
    if state["game"] == "REAKTION":
        state["game_data"] = {"go": False, "info": "Warte auf GRÜN..."}
        broadcast_state()
        socketio.sleep(random.uniform(2.0, 5.0))
        if state["status"] == "PLAYING" and state["game"] == "REAKTION":
            state["game_data"] = {"go": True, "info": "JETZT KLICKEN!"}
            broadcast_state()

    elif state["game"] == "SSP":
        state["game_data"] = {"choices": {}, "info": "Wähle Schere, Stein oder Papier!"}
        broadcast_state()

    elif state["game"] == "KLICKER":
        state["game_data"] = {"clicks": {1: 0, 2: 0}, "info": "Klicke so schnell du kannst!"}
        broadcast_state()
        socketio.sleep(5)
        if state["status"] == "PLAYING" and state["game"] == "KLICKER":
            c1 = state["game_data"]["clicks"].get(1, 0)
            c2 = state["game_data"]["clicks"].get(2, 0)
            if c1 > c2:
                finish_round(1, f"Klick-Sieg ({c1} zu {c2})!")
            elif c2 > c1:
                finish_round(2, f"Klick-Sieg ({c2} zu {c1})!")
            else:
                finish_round(0, f"Unentschieden ({c1} Klicks)!")

def finish_round(winning_slot, message):
    if state["status"] != "PLAYING":
        return
    state["status"] = "ROUND_OVER"
    if winning_slot in:
        for p in state["players"].values():
            if p["slot"] == winning_slot:
                p["score"] += 1
                message = f"{p['name']}: {message}"
    state["game_data"]["info"] = message
    broadcast_state()
    socketio.sleep(3)
    start_next_round()

@socketio.on("join_game")
def handle_join(data):
    sid = request.sid
    name = data.get("name", "Spieler")[:15].strip() or "Spieler"
    taken_slots = [p["slot"] for p in state["players"].values()]
    
    if 1 not in taken_slots:
        slot = 1
    elif 2 not in taken_slots:
        slot = 2
    else:
        emit("join_error", {"msg": "Arena ist voll! Bitte warte auf die nächste Runde."})
        return

    state["players"][sid] = {"name": name, "slot": slot, "score": 0}
    emit("joined", {"slot": slot, "name": name})
    broadcast_state()

    if len(state["players"]) == 2 and state["status"] == "WAITING":
        socketio.start_background_task(start_next_round)

@socketio.on("player_action")
def handle_action(data):
    sid = request.sid
    if sid not in state["players"] or state["status"] != "PLAYING":
        return

    player = state["players"][sid]
    slot = player["slot"]
    other_slot = 2 if slot == 1 else 1
    game = state["game"]

    if game == "REAKTION":
        if state["game_data"].get("go"):
            finish_round(slot, "Blitzschnelle Reaktion!")
        else:
            finish_round(other_slot, "Fehlstart des Gegners!")

    elif game == "SSP":
        choice = data.get("choice")
        choices = state["game_data"]["choices"]
        if slot not in choices and choice in ["Schere", "Stein", "Papier"]:
            choices[slot] = choice
            state["game_data"]["info"] = f"{len(choices)}/2 haben gewählt..."
            broadcast_state()
            if len(choices) == 2:
                c1, c2 = choices[1], choices[2]
                if c1 == c2:
                    finish_round(0, f"Beide nahmen {c1}!")
                elif (c1 == "Schere" and c2 == "Papier") or (c1 == "Stein" and c2 == "Schere") or (c1 == "Papier" and c2 == "Stein"):
                    finish_round(1, f"{c1} schlägt {c2}!")
                else:
                    finish_round(2, f"{c2} schlägt {c1}!")

    elif game == "KLICKER":
        state["game_data"]["clicks"][slot] += 1

@socketio.on("disconnect")
def handle_disconnect():
    sid = request.sid
    if sid in state["players"]:
        del state["players"][sid]
        if state["status"] != "WAITING":
            state["game_data"]["info"] = "Ein Spieler hat verlassen!"
            socketio.sleep(3)
            reset_arena()

PLAYER_HTML = """
<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>1vs1 Controller</title>
    <script src="https://cloudflare.com"></script>
    <style>
        body { margin: 0; background: #0f172a; color: white; font-family: sans-serif; display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; padding: 20px; box-sizing: border-box; text-align: center; }
        input { font-size: 22px; padding: 15px; border-radius: 10px; border: none; width: 100%; max-width: 300px; margin-bottom: 15px; text-align: center; }
        button { font-size: 24px; font-weight: bold; padding: 20px 30px; border-radius: 15px; border: none; background: #38bdf8; color: #0f172a; width: 100%; max-width: 320px; cursor: pointer; margin: 10px 0; touch-action: manipulation; }
        button:active { transform: scale(0.96); }
        .big-btn { height: 220px; font-size: 36px; background: #facc15; }
        .hidden { display: none; }
    </style>
</head>
<body>
    <div id="join-screen">
        <h2>1vs1 Minigame Arena</h2>
        <input type="text" id="username" placeholder="Dein Name" maxlength="15">
        <button onclick="joinGame()">Arena beitreten</button>
        <p id="error-msg" style="color: #f43f5e;"></p>
    </div>
    <div id="game-screen" class="hidden" style="width: 100%;">
        <h3 id="status-text">Warte auf Mitspieler...</h3>
        <div id="controls"></div>
    </div>

    <script>
        const socket = io();
        let mySlot = null;

        function joinGame() {
            const name = document.getElementById("username").value;
            socket.emit("join_game", { name: name });
        }

        socket.on("join_error", (data) => {
            document.getElementById("error-msg").innerText = data.msg;
        });

        socket.on("joined", (data) => {
            mySlot = data.slot;
            document.getElementById("join-screen").classList.add("hidden");
            document.getElementById("game-screen").classList.remove("hidden");
        });

        socket.on("state_update", (data) => {
            if (!mySlot) return;
            const statusText = document.getElementById("status-text");
            const controls = document.getElementById("controls");
            controls.innerHTML = "";

            if (data.status === "WAITING") {
                statusText.innerText = "Du bist drin! Warte auf Gegner...";
            } else if (data.status === "COUNTDOWN") {
                statusText.innerText = "Nächstes Spiel: " + data.game;
            } else if (data.status === "PLAYING") {
                statusText.innerText = data.game;
                if (data.game === "REAKTION") {
                    controls.innerHTML = `<button class="big-btn" style="background:${data.game_data.go ? '#22c55e' : '#ef4444'}" onclick="sendAction({})">${data.game_data.go ? 'JETZT!' : 'WARTEN...'}</button>`;
                } else if (data.game === "SSP") {
                    controls.innerHTML = `
                        <button onclick="sendAction({choice: 'Schere'})">Schere</button>
                        <button onclick="sendAction({choice: 'Stein'})">Stein</button>
                        <button onclick="sendAction({choice: 'Papier'})">Papier</button>
                    `;
                } else if (data.game === "KLICKER") {
                    controls.innerHTML = `<button class="big-btn" onclick="sendAction({})">KLICK MICH!</button>`;
                }
            } else {
                statusText.innerText = data.game_data.info || "Runde beendet!";
            }
        });

        function sendAction(payload) {
            socket.emit("player_action", payload);
        }
    </script>
</body>
</html>
"""

@app.route("/")
def index():
    return render_template_string(PLAYER_HTML)

if __name__ == "__main__":
    socketio.start_background_task(stream_loop)
    socketio.run(app, host="0.0.0.0", port=7860)

