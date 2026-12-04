import os, io, time, random, subprocess
from PIL import Image, ImageDraw, ImageFont
from flask import Flask, render_template_string, request, Response
from flask_socketio import SocketIO, emit

app = Flask(__name__)
app.config['SECRET_KEY'] = 'arena_hd_secret'
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="eventlet")

WIDTH, HEIGHT, FPS = 1280, 720, 25
state = {"players": {}, "status": "WAITING", "game": None, "game_data": {}, "winner": None, "is_live": False}
GAMES = ["REAKTION", "SSP", "KLICKER"]

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
font_large = ImageFont.truetype(FONT_PATH, 64)
font_medium = ImageFont.truetype(FONT_PATH, 40)
font_small = ImageFont.truetype(FONT_PATH, 26)

def draw_centered_text(draw, text, y, font, fill):
    bbox = draw.textbbox((0, 0), text, font=font)
    draw.text(((WIDTH - (bbox[2] - bbox[0])) // 2, y), text, font=font, fill=fill)

def render_image():
    bg = (22, 163, 74) if (state["status"] == "PLAYING" and state["game"] == "REAKTION" and state["game_data"].get("go")) else (15, 23, 42)
    img = Image.new("RGB", (WIDTH, HEIGHT), bg)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, WIDTH, 110], fill=(30, 41, 59))
    draw.line([0, 110, WIDTH, 110], fill=(56, 189, 248), width=4)

    p1 = next((p for p in state["players"].values() if p["slot"] == 1), None)
    p2 = next((p for p in state["players"].values() if p["slot"] == 2), None)
    p1_t = f"{p1['name']}  [{p1['score']}]" if p1 else "Freier Platz 1"
    p2_t = f"[{p2['score']}]  {p2['name']}" if p2 else "[0]  Freier Platz 2"

    draw.text((40, 32), p1_t, font=font_medium, fill=(56, 189, 248))
    draw_centered_text(draw, "VS", 35, font_small, (148, 163, 184))
    b2 = draw.textbbox((0, 0), p2_t, font=font_medium)
    draw.text((WIDTH - 40 - (b2[2] - b2[0]), 32), p2_t, font=font_medium, fill=(244, 63, 94))

    if state["status"] == "WAITING":
        draw_centered_text(draw, "1VS1 MINIGAME ARENA", 240, font_medium, (250, 204, 21))
        draw_centered_text(draw, "Tritt jetzt über den Link im Chat bei!", 340, font_large, (255, 255, 255))
    elif state["status"] == "GAME_OVER":
        draw_centered_text(draw, "CHAMPION DER ARENA", 230, font_medium, (250, 204, 21))
        draw_centered_text(draw, f"{state['winner']} GEWINNT!", 330, font_large, (74, 222, 128))
    else:
        draw_centered_text(draw, f"SPIEL: {state['game']}", 210, font_medium, (250, 204, 21))
        draw_centered_text(draw, state["game_data"].get("info", ""), 320, font_large, (255, 255, 255))
        if state["game"] == "KLICKER" and "clicks" in state["game_data"]:
            c = state["game_data"]["clicks"]
            draw_centered_text(draw, f"{c.get(1, 0)}   :   {c.get(2, 0)}", 440, font_large, (56, 189, 248))

    draw.rectangle([0, HEIGHT - 60, WIDTH, HEIGHT], fill=(30, 41, 59))
    draw_centered_text(draw, "First to 5 Punkte gewinnt die Arena!", HEIGHT - 45, font_small, (148, 163, 184))
    return img
def stream_loop():
    key = os.environ.get("TWITCH_KEY", "").strip()
    cmd = ["ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-b:v", "3000k", "-maxrate", "3000k", "-bufsize", "6000k", "-pix_fmt", "yuv420p", "-g", str(FPS * 2), "-c:a", "aac", "-b:a", "128k", "-f", "flv", f"rtmp://live.twitch.tv/app/{key}"]
    while True:
        if not state["is_live"] or not key:
            socketio.sleep(0.5)
            continue
        try:
            proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
            while state["is_live"]:
                t0 = time.time()
                proc.stdin.write(render_image().tobytes())
                proc.stdin.flush()
                if time.time() - t0 < 1.0 / FPS:
                    socketio.sleep((1.0 / FPS) - (time.time() - t0))
            proc.terminate()
        except Exception:
            socketio.sleep(2)

def reset_arena():
    state.update({"players": {}, "status": "WAITING", "game": None, "game_data": {}, "winner": None})
    broadcast_state()

def broadcast_state():
    socketio.emit("state_update", {"status": state["status"], "game": state["game"], "game_data": state["game_data"], "is_live": state["is_live"]})

def start_next_round():
    if len(state["players"]) < 2:
        return reset_arena()
    for p in state["players"].values():
        if p["score"] >= 5:
            state["status"], state["winner"] = "GAME_OVER", p["name"]
            broadcast_state()
            socketio.sleep(10)
            return reset_arena()

    state["status"], state["game"], state["game_data"] = "COUNTDOWN", random.choice(GAMES), {"info": "Macht euch bereit!"}
    broadcast_state()
    socketio.sleep(3)
    if len(state["players"]) < 2:
        return reset_arena()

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
            c1, c2 = state["game_data"]["clicks"][1], state["game_data"]["clicks"][2]
            if c1 > c2: finish_round(1, f"Klick-Sieg ({c1}:{c2})!")
            elif c2 > c1: finish_round(2, f"Klick-Sieg ({c2}:{c1})!")
            else: finish_round(0, f"Unentschieden ({c1})!")
def finish_round(win_slot, msg):
    if state["status"] != "PLAYING": return
    state["status"] = "ROUND_OVER"
        if win_slot == 1 or win_slot == 2:
        for p in state["players"].values():
            if p["slot"] == win_slot:
                p["score"] += 1
                msg = f"{p['name']}: {msg}"
    state["game_data"]["info"] = msg
    broadcast_state()
    socketio.sleep(3)
    start_next_round()

@socketio.on("toggle_live")
def handle_toggle_live(data):
    state["is_live"] = bool(data.get("live"))
    broadcast_state()

@socketio.on("join_game")
def handle_join(data):
    sid = request.sid
    name = data.get("name", "Spieler")[:15].strip() or "Spieler"
    taken = [p["slot"] for p in state["players"].values()]
    slot = 1 if 1 not in taken else (2 if 2 not in taken else 0)
    if not slot: return emit("join_error", {"msg": "Arena ist voll!"})
    state["players"][sid] = {"name": name, "slot": slot, "score": 0}
    emit("joined", {"slot": slot})
    broadcast_state()
    if len(state["players"]) == 2 and state["status"] == "WAITING":
        socketio.start_background_task(start_next_round)

@socketio.on("player_action")
def handle_action(data):
    sid = request.sid
    if sid not in state["players"] or state["status"] != "PLAYING": return
    slot = state["players"][sid]["slot"]
    other = 2 if slot == 1 else 1
    if state["game"] == "REAKTION":
        finish_round(slot, "Blitzschnell!") if state["game_data"].get("go") else finish_round(other, "Fehlstart!")
    elif state["game"] == "SSP":
        ch = data.get("choice")
        choices = state["game_data"]["choices"]
        if slot not in choices and ch in ["Schere", "Stein", "Papier"]:
            choices[slot] = ch
            state["game_data"]["info"] = f"{len(choices)}/2 haben gewählt..."
            broadcast_state()
            if len(choices) == 2:
                c1, c2 = choices[1], choices[2]
                if c1 == c2: finish_round(0, f"Beide {c1}!")
                elif (c1=="Schere" and c2=="Papier") or (c1=="Stein" and c2=="Schere") or (c1=="Papier" and c2=="Stein"): finish_round(1, f"{c1} schlägt {c2}!")
                else: finish_round(2, f"{c2} schlägt {c1}!")
    elif state["game"] == "KLICKER":
        state["game_data"]["clicks"][slot] += 1

@socketio.on("disconnect")
def handle_disconnect():
    if request.sid in state["players"]:
        del state["players"][request.sid]
        if state["status"] != "WAITING":
            state["game_data"]["info"] = "Spieler hat verlassen!"
            socketio.sleep(3)
 ADMIN_HTML = """<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vorschau</title><script src="https://cloudflare.com"></script><style>body{margin:0;background:#090d16;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;padding:20px;text-align:center}img{width:100%;max-width:900px;border:3px solid #38bdf8;border-radius:12px}.controls{margin-top:20px;display:flex;gap:15px}button{font-size:20px;font-weight:bold;padding:15px 30px;border-radius:10px;border:none;cursor:pointer}.live{background:#ef4444;color:#fff}.stop{background:#475569;color:#fff}</style></head><body><h2>Stream-Vorschau (HD 720p)</h2><p id="st">Status: OFFLINE (Nur Vorschau)</p><img id="prev" src="/preview.jpg"><div class="controls"><button class="live" onclick="s(true)">🔴 JETZT LIVE GEHEN</button><button class="stop" onclick="s(false)">⏹ STOPPEN</button></div><script>const io_s=io();setInterval(()=>{document.getElementById("prev").src="/preview.jpg?t="+Date.now()},400);function s(v){io_s.emit("toggle_live",{live:v})}io_s.on("state_update",d=>{document.getElementById("st").innerText=d.is_live?"Status: 🔴 LIVE AUF TWITCH":"Status: OFFLINE (Nur Vorschau)"})</script></body></html>"""

PLAYER_HTML = """<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>Controller</title><script src="https://cloudflare.com"></script><style>body{margin:0;background:#0f172a;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;justify-content:center;align-items:center;height:100vh;padding:20px;text-align:center}input{font-size:22px;padding:15px;border-radius:10px;border:none;width:100%;max-width:300px;margin-bottom:15px;text-align:center}button{font-size:24px;font-weight:bold;padding:20px;border-radius:15px;border:none;background:#38bdf8;color:#0f172a;width:100%;max-width:320px;margin:10px 0}.big{height:200px;font-size:34px;background:#facc15}.hidden{display:none}</style></head><body><div id="j"><h2>1vs1 Arena</h2><input id="u" placeholder="Dein Name" maxlength="15"><button onclick="jg()">Beitreten</button><p id="e" style="color:#f43f5e"></p></div><div id="g" class="hidden" style="width:100%"><h3 id="t">Warte...</h3><div id="c"></div></div><script>const s=io();let m=null;function jg(){s.emit("join_game",{name:document.getElementById("u").value})}s.on("join_error",d=>document.getElementById("e").innerText=d.msg);s.on("joined",d=>{m=d.slot;document.getElementById("j").classList.add("hidden");document.getElementById("g").classList.remove("hidden")});s.on("state_update",d=>{if(!m)return;const t=document.getElementById("t"),c=document.getElementById("c");c.innerHTML="";if(d.status=="WAITING")t.innerText="Warte auf Gegner...";else if(d.status=="COUNTDOWN")t.innerText="Gleich: "+d.game;else if(d.status=="PLAYING"){t.innerText=d.game;if(d.game=="REAKTION")c.innerHTML=`<button class="big" style="background:${d.game_data.go?'#22c55e':'#ef4444'}" onclick="act({})">${d.game_data.go?'JETZT!':'WARTEN...'}</button>`;else if(d.game=="SSP")c.innerHTML=`<button onclick="act({choice:'Schere'})">Schere</button><button onclick="act({choice:'Stein'})">Stein</button><button onclick="act({choice:'Papier'})">Papier</button>`;else if(d.game=="KLICKER")c.innerHTML=`<button class="big" onclick="act({})">KLICK MICH!</button>`}else t.innerText=d.game_data.info||"Fertig!"});function act(p){s.emit("player_action",p)}</script></body></html>"""

@app.route("/")
def index(): return render_template_string(PLAYER_HTML)

@app.route("/admin")
def admin(): return render_template_string(ADMIN_HTML)

@app.route("/preview.jpg")
def preview():
    buf = io.BytesIO()
    render_image().save(buf, format="JPEG", quality=85)
    return Response(buf.getvalue(), mimetype="image/jpeg")

if __name__ == "__main__":
    socketio.start_background_task(stream_loop)
    socketio.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 7860)))
           reset_arena()
