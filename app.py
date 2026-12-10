import textwrap

exec(textwrap.dedent("""
import os, io, time, uuid, random, socket, threading, subprocess, urllib.parse
from PIL import Image, ImageDraw, ImageFont
from flask import Flask, request, Response, jsonify
from games import ALL_GAMES, generate_round

app = Flask(__name__)
WIDTH, HEIGHT, FPS = 1280, 720, 25

state = {"players": [], "status": "WAITING", "game": None, "game_data": {}, "winner": None, "is_live": False, "live_status": "OFFLINE", "live_error": None, "music_url": "", "music_status": "OFF", "music_error": None, "stream_generation": 0, "round_num": 0}

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
font_xl = ImageFont.truetype(FONT_PATH, 64)
font_lg = ImageFont.truetype(FONT_PATH, 42)
font_md = ImageFont.truetype(FONT_PATH, 30)
font_sm = ImageFont.truetype(FONT_PATH, 22)

def draw_center(draw, text, y, font, fill):
    bbox = draw.textbbox((0, 0), str(text), font=font)
    draw.text(((WIDTH - (bbox[2] - bbox[0])) // 2, y), str(text), font=font, fill=fill)

def render_image():
    g = state["game"]
    gd = state["game_data"]
    is_go = state["status"] == "PLAYING" and g == "REAKTION" and gd.get("go")
    bg = (6, 78, 59) if is_go else (10, 14, 28)
    img = Image.new("RGB", (WIDTH, HEIGHT), bg)
    draw = ImageDraw.Draw(img)

    grid_col = (16, 185, 129) if is_go else (22, 30, 54)
    for x in range(0, WIDTH, 64): draw.line([(x, 0), (x, HEIGHT)], fill=grid_col, width=1)
    for y in range(0, HEIGHT, 64): draw.line([(0, y), (WIDTH, y)], fill=grid_col, width=1)

    p1 = state["players"][0] if len(state["players"]) > 0 else None
    p2 = state["players"][1] if len(state["players"]) > 1 else None

    draw.rounded_rectangle([30, 22, 540, 128], radius=18, fill=(17, 25, 48), outline=(56, 189, 248), width=3)
    draw.text((52, 34), p1["name"] if p1 else "FREIER PLATZ 1", font=font_md, fill=(56, 189, 248))
    s1 = p1["score"] if p1 else 0
    for i in range(5):
        draw.rounded_rectangle([52 + i * 44, 84, 86 + i * 44, 110], radius=6, fill=(56, 189, 248) if i < s1 else (45, 58, 92))

    draw.rounded_rectangle([585, 34, 695, 116], radius=16, fill=(30, 27, 75), outline=(192, 132, 252), width=3)
    draw_center(draw, "VS", 54, font_md, (232, 121, 249))

    draw.rounded_rectangle([740, 22, 1250, 128], radius=18, fill=(17, 25, 48), outline=(244, 63, 94), width=3)
    p2_name = p2["name"] if p2 else "FREIER PLATZ 2"
    b2 = draw.textbbox((0, 0), p2_name, font=font_md)
    draw.text((1228 - (b2[2] - b2[0]), 34), p2_name, font=font_md, fill=(244, 63, 94))
    s2 = p2["score"] if p2 else 0
    for i in range(5):
        draw.rounded_rectangle([1228 - (i + 1) * 44 + 10, 84, 1228 - i * 44, 110], radius=6, fill=(244, 63, 94) if i < s2 else (45, 58, 92))

    draw.rounded_rectangle([70, 158, 1210, 625], radius=26, fill=(15, 22, 42), outline=(52, 211, 153) if is_go else (99, 102, 241), width=4)

    if state["status"] == "WAITING":
        draw.rounded_rectangle([400, 185, 880, 235], radius=12, fill=(30, 27, 75))
        draw_center(draw, "45 ACTION & PARTY SPIELE", 196, font_sm, (192, 132, 252))
        draw_center(draw, "1VS1 CYBER ARENA", 285, font_xl, (255, 255, 255))
        draw_center(draw, "Öffne den Link im Chat zum Mitspielen!", 395, font_lg, (56, 189, 248))
        draw_center(draw, "Tipp: Schreibe !bot im Chat für ein Solo-Match", 495, font_md, (250, 204, 21))
    elif state["status"] == "GAME_OVER":
        draw_center(draw, "ARENA CHAMPION", 220, font_lg, (250, 204, 21))
        draw_center(draw, f"{state['winner']}", 330, font_xl, (74, 222, 128))
        draw_center(draw, "Arena wird gleich für neue Spieler geöffnet!", 465, font_md, (148, 163, 184))
    else:
        draw.rounded_rectangle([420, 176, 860, 226], radius=14, fill=(30, 41, 59))
        draw_center(draw, f"RUNDE {state['round_num']} • {g}", 188, font_sm, (250, 204, 21))

        if state["status"] == "PLAYING" and g == "LASER_SCHUSS":
            draw.rounded_rectangle([240, 310, 1040, 360], radius=12, fill=(30, 41, 59), outline=(148, 163, 184), width=2)
            draw.rectangle([585, 312, 695, 358], fill=(34, 197, 94))
            cx = int(640 + gd.get("pos", 0.0) * 380)
            draw.ellipse([cx - 22, 305, cx + 22, 365], fill=(239, 68, 68), outline=(255, 255, 255), width=3)
            draw_center(draw, gd.get("info", ""), 430, font_md, (226, 232, 240))
        elif state["status"] == "PLAYING" and g == "METEORIT":
            my = int(gd.get("y", 230))
            draw.rectangle([280, 470, 1000, 505], fill=(34, 197, 94))
            draw_center(draw, "SCHILD-ZONE", 475, font_sm, (15, 23, 42))
            draw.ellipse([605, my - 35, 675, my + 35], fill=(249, 115, 22), outline=(250, 204, 21), width=4)
            draw_center(draw, gd.get("info", ""), 540, font_md, (226, 232, 240))
        elif state["status"] == "PLAYING" and g == "TAUZIEHEN":
            draw.line([(240, 340), (1040, 340)], fill=(148, 163, 184), width=8)
            draw.line([(240, 290), (240, 390)], fill=(56, 189, 248), width=6)
            draw.line([(1040, 290), (1040, 390)], fill=(244, 63, 94), width=6)
            rx = int(640 + gd.get("rope", 0) * 40)
            draw.ellipse([rx - 28, 312, rx + 28, 368], fill=(250, 204, 21), outline=(255, 255, 255), width=3)
            draw_center(draw, gd.get("info", ""), 440, font_md, (226, 232, 240))
        elif state["status"] == "PLAYING" and g == "ZEITBOMBE":
            bx = 340 if gd.get("holder") == 0 else 940
            bcol = (56, 189, 248) if gd.get("holder") == 0 else (244, 63, 94)
            draw.ellipse([bx - 55, 280, bx + 55, 390], fill=(239, 68, 68), outline=(250, 204, 21), width=5)
            draw.text((bx - 36, 318), "BOMB", font=font_sm, fill=(255, 255, 255))
            holder_name = p1["name"] if (gd.get("holder") == 0 and p1) else (p2["name"] if p2 else "Spieler 2")
            draw_center(draw, f"Bombe bei: {holder_name}", 430, font_lg, bcol)
            draw_center(draw, gd.get("info", ""), 510, font_md, (226, 232, 240))
        else:
            q = gd.get("q", "")
            if q:
                draw_center(draw, q, 275, font_xl, gd.get("q_color", (255, 255, 255)))
            info = gd.get("info", "")
            draw_center(draw, info, 415 if q else 330, font_md if q else font_lg, (226, 232, 240))
            if g == "KLICKER" and "clicks" in gd:
                c = gd["clicks"]
                draw_center(draw, f"{c[0]}   :   {c[1]}", 455, font_xl, (56, 189, 248))

    draw.rectangle([0, HEIGHT - 54, WIDTH, HEIGHT], fill=(17, 25, 48))
    draw.line([(0, HEIGHT - 54), (WIDTH, HEIGHT - 54)], fill=(56, 189, 248), width=2)
    draw_center(draw, "45 ACTION & PARTY MINISPIELE  |  CHAT: !arena  •  !bot", HEIGHT - 40, font_sm, (148, 163, 184))
    return img
"""))
exec(textwrap.dedent("""
def reset_arena():
    state.update({"players": [], "status": "WAITING", "game": None, "game_data": {}, "winner": None, "round_num": 0})

def add_bot_player():
    if len(state["players"]) == 1 and state["status"] == "WAITING":
        state["players"].append({"id": "BOT", "name": "CyberBot", "score": 0, "is_bot": True})
        threading.Thread(target=game_loop, daemon=True).start()
        return True
    return False

def finish_round(win_idx, msg):
    if state["status"] != "PLAYING": return
    state["status"] = "ROUND_OVER"
    if win_idx in (0, 1) and len(state["players"]) > win_idx:
        state["players"][win_idx]["score"] += 1
        msg = f"{state['players'][win_idx]['name']}: {msg}"
    state["game_data"]["info"] = msg
    time.sleep(2.6)
    game_loop()

def action_ticker(round_id):
    g, gd = state["game"], state["game_data"]
    if g == "LASER_SCHUSS":
        while state["status"] == "PLAYING" and state["round_num"] == round_id:
            gd["pos"] += 0.055 * gd["dir"]
            if gd["pos"] >= 1.0: gd["pos"], gd["dir"] = 1.0, -1
            elif gd["pos"] <= -1.0: gd["pos"], gd["dir"] = -1.0, 1
            time.sleep(0.04)
    elif g == "METEORIT":
        gd["y"] = 230
        while state["status"] == "PLAYING" and state["round_num"] == round_id:
            gd["y"] += 7
            if gd["y"] > 515:
                finish_round(-1, "Meteorit ist ungebremst eingeschlagen!")
                break
            time.sleep(0.04)
    elif g == "ZEITBOMBE":
        end_t = time.time() + gd["fuse"]
        while state["status"] == "PLAYING" and state["round_num"] == round_id:
            if time.time() >= end_t:
                loser = gd["holder"]
                finish_round(1 - loser, "BOOM! Bombe ist beim Gegner explodiert!")
                break
            time.sleep(0.05)

def bot_play_thread():
    if not any(p.get("is_bot") for p in state["players"]): return
    bot_idx = 1 if state["players"][1].get("is_bot") else 0
    g, gd = state["game"], state["game_data"]
    if g == "LASER_SCHUSS":
        while state["status"] == "PLAYING":
            if abs(gd.get("pos", 1.0)) < 0.13 and random.random() < 0.25:
                process_action(bot_idx, "FIRE"); break
            time.sleep(0.05)
    elif g == "METEORIT":
        while state["status"] == "PLAYING":
            if gd.get("y", 0) >= 468:
                process_action(bot_idx, "SHIELD"); break
            time.sleep(0.03)
    elif g == "TAUZIEHEN":
        while state["status"] == "PLAYING":
            time.sleep(random.uniform(0.18, 0.28))
            if state["status"] == "PLAYING": process_action(bot_idx, "PULL")
    elif g == "ZEITBOMBE":
        while state["status"] == "PLAYING":
            if gd.get("holder") == bot_idx:
                time.sleep(random.uniform(0.45, 0.9))
                if state["status"] == "PLAYING": process_action(bot_idx, "PASS")
            time.sleep(0.08)
    elif g == "REAKTION":
        while state["status"] == "PLAYING" and not gd.get("go"): time.sleep(0.05)
        time.sleep(random.uniform(0.35, 0.7))
        if state["status"] == "PLAYING": finish_round(bot_idx, "Bot war blitzschnell!")
    elif g == "FALSCH_ALARM":
        time.sleep(3.5)
        if state["status"] == "PLAYING": finish_round(bot_idx, "Bot hat die Nerven behalten!")
    elif g == "STOPPUHR":
        time.sleep(random.uniform(2.8, 3.2))
        if state["status"] == "PLAYING": process_action(bot_idx, "STOP")
    elif g == "KLICKER":
        while state["status"] == "PLAYING":
            time.sleep(random.uniform(0.15, 0.25))
            if state["status"] == "PLAYING": gd["clicks"][bot_idx] += 1
    elif g in ("SSP", "ZAHLEN"):
        time.sleep(1.3)
        if state["status"] == "PLAYING":
            opts = gd.get("opts") or list(range(1, 11))
            process_action(bot_idx, random.choice(opts))
    else:
        time.sleep(random.uniform(1.9, 3.5))
        if state["status"] == "PLAYING":
            ans = gd.get("ans")
            opts = gd.get("opts", [ans])
            process_action(bot_idx, ans if random.random() < 0.75 else random.choice(opts))

def game_loop():
    if len(state["players"]) < 2: return reset_arena()
    for p in state["players"]:
        if p["score"] >= 5:
            state["status"], state["winner"] = "GAME_OVER", p["name"]
            time.sleep(8)
            return reset_arena()

    state["round_num"] += 1
    g = random.choice(ALL_GAMES)
    state.update({"status": "COUNTDOWN", "game": g, "game_data": {"info": "Macht euch bereit!"}})
    time.sleep(2.0)
    if len(state["players"]) < 2: return reset_arena()

    gd = generate_round(g)
    gd["start_time"] = time.time()
    state.update({"status": "PLAYING", "game_data": gd})
    threading.Thread(target=action_ticker, args=(state["round_num"],), daemon=True).start()
    threading.Thread(target=bot_play_thread, daemon=True).start()

    if g == "REAKTION":
        time.sleep(random.uniform(1.8, 4.0))
        if state["status"] == "PLAYING" and state["game"] == "REAKTION":
            state["game_data"].update({"go": True, "info": "JETZT DRÜCKEN!"})
    elif g == "FALSCH_ALARM":
        time.sleep(3.8)
        if state["status"] == "PLAYING" and state["game"] == "FALSCH_ALARM":
            finish_round(-1, "Keiner hat gedrückt – Unentschieden!")
    elif g == "KLICKER":
        time.sleep(5)
        if state["status"] == "PLAYING" and state["game"] == "KLICKER":
            c0, c1 = state["game_data"]["clicks"]
            if c0 > c1: finish_round(0, f"Klick-Sieg ({c0}:{c1})!")
            elif c1 > c0: finish_round(1, f"Klick-Sieg ({c1}:{c0})!")
            else: finish_round(-1, f"Unentschieden ({c0})!")
"""))
exec(textwrap.dedent("""
def process_action(idx, val):
    if state["status"] != "PLAYING": return
    g, other, gd = state["game"], 1 - idx, state["game_data"]
    if g == "LASER_SCHUSS":
        if abs(gd.get("pos", 1.0)) <= 0.16: finish_round(idx, "Volltreffer genau ins Schwarze!")
        else: finish_round(other, "Daneben geschossen!")
    elif g == "METEORIT":
        y = gd.get("y", 0)
        if 455 <= y <= 515: finish_round(idx, "Perfekter Schild-Block im letzten Moment!")
        else: finish_round(other, "Schild viel zu früh aktiviert!")
    elif g == "TAUZIEHEN":
        gd["rope"] += -1 if idx == 0 else 1
        if gd["rope"] <= -10: finish_round(0, "Energie-Kugel komplett rübergezogen!")
        elif gd["rope"] >= 10: finish_round(1, "Energie-Kugel komplett rübergezogen!")
    elif g == "ZEITBOMBE":
        if gd.get("holder") == idx: gd["holder"] = other
    elif g == "REAKTION":
        finish_round(idx, "Blitzschnell!") if gd.get("go") else finish_round(other, "Fehlstart!")
    elif g == "FALSCH_ALARM":
        finish_round(other, "Gegner ist auf die Falle reingefallen!")
    elif g == "STOPPUHR":
        finish_round(idx, f"Gestoppt bei {time.time() - gd['start_time']:.2f}s!")
    elif g == "KLICKER":
        gd["clicks"][idx] += 1
    elif g == "SSP":
        ch = gd["choices"]
        if idx not in ch and val in ["Schere", "Stein", "Papier"]:
            ch[idx] = val
            gd["info"] = f"{len(ch)}/2 haben gewählt..."
            if len(ch) == 2:
                c0, c1 = ch[0], ch[1]
                if c0 == c1: finish_round(-1, f"Beide {c0}!")
                elif (c0=="Schere" and c1=="Papier") or (c0=="Stein" and c1=="Schere") or (c0=="Papier" and c1=="Stein"): finish_round(0, f"{c0} schlägt {c1}!")
                else: finish_round(1, f"{c1} schlägt {c0}!")
    elif g == "ZAHLEN":
        gs = gd["guesses"]
        if idx not in gs:
            gs[idx] = int(val)
            gd["info"] = f"{len(gs)}/2 haben getippt..."
            if len(gs) == 2:
                t = gd["target"]
                d0, d1 = abs(gs[0] - t), abs(gs[1] - t)
                if d0 < d1: finish_round(0, f"Zahl war {t} ({gs[0]} vs {gs[1]})!")
                elif d1 < d0: finish_round(1, f"Zahl war {t} ({gs[0]} vs {gs[1]})!")
                else: finish_round(-1, f"Zahl war {t} – Gleichstand!")
    else:
        if str(val) == str(gd.get("ans")): finish_round(idx, "Richtig und schneller!")
        else: finish_round(other, "Gegner hat falsch getippt!")

def collect_stream_errors(pipe, errors):
    for line in pipe:
        message = line.decode("utf-8", errors="replace").strip()
        if message:
            errors.append(message)
            del errors[:-5]

def validate_youtube_url(url):
    try:
        parsed = urllib.parse.urlsplit(url)
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Ungültiger YouTube-Link.") from exc
    host = (parsed.hostname or "").lower()
    is_youtube = host == "youtu.be" or host == "youtube.com" or host.endswith(".youtube.com")
    if len(url) > 2048 or parsed.scheme != "https" or not is_youtube or parsed.username or parsed.password or port not in (None, 443):
        raise ValueError("Bitte einen gültigen HTTPS-Link von YouTube oder youtu.be verwenden.")

def stream_loop():
    key = os.environ.get("TWITCH_KEY", "").strip()
    while True:
        if not state["is_live"] or not key:
            time.sleep(0.5)
            continue
        generation = state["stream_generation"]
        playlist_url = state["music_url"]
        proc = None
        mpv_proc = None
        audio_read_fd = None
        audio_write_fd = None
        errors = []
        try:
            cmd = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-"]
            if playlist_url:
                audio_read_fd, audio_write_fd = os.pipe()
                cmd.extend(["-thread_queue_size", "512", "-f", "s16le", "-ar", "44100", "-ac", "2", "-i", f"pipe:{audio_read_fd}"])
            else:
                cmd.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"])
            cmd.extend(["-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-b:v", "3000k", "-maxrate", "3000k", "-bufsize", "6000k", "-pix_fmt", "yuv420p", "-g", str(FPS * 2), "-c:a", "aac", "-b:a", "128k", "-f", "flv", f"rtmp://live.twitch.tv/app/{key}"])
            proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, bufsize=0)
            threading.Thread(target=collect_stream_errors, args=(proc.stderr, errors), daemon=True).start()
            if audio_read_fd is not None:
                os.close(audio_read_fd)
                audio_read_fd = None
                mpv_cmd = ["mpv", "--no-video", "--really-quiet", "--ytdl-format=bestaudio", "--loop-playlist=inf", "--audio-samplerate=44100", "--audio-channels=stereo", "--audio-format=s16", "--ao=pcm", "--ao-pcm-waveheader=no", f"--ao-pcm-file=/dev/fd/{audio_write_fd}", playlist_url]
                mpv_proc = subprocess.Popen(mpv_cmd, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, pass_fds=(audio_write_fd,))
                os.close(audio_write_fd)
                audio_write_fd = None
                threading.Thread(target=collect_stream_errors, args=(mpv_proc.stderr, errors), daemon=True).start()
            state.update({"live_status": "LIVE", "live_error": None})
            while state["is_live"] and state["stream_generation"] == generation:
                if proc.poll() is not None:
                    reason = errors[-1] if errors else f"Exit-Code {proc.returncode}"
                    raise RuntimeError(f"ffmpeg wurde beendet: {reason}")
                if mpv_proc is not None and mpv_proc.poll() is not None:
                    reason = errors[-1] if errors else f"mpv wurde mit Exit-Code {mpv_proc.returncode} beendet."
                    raise RuntimeError(reason)
                t0 = time.time()
                proc.stdin.write(render_image().tobytes())
                if time.time() - t0 < 1.0 / FPS: time.sleep((1.0 / FPS) - (time.time() - t0))
        except (BrokenPipeError, OSError, RuntimeError) as exc:
            if state["is_live"]:
                reason = errors[-1] if errors else str(exc)
                state.update({"is_live": False, "live_status": "ERROR", "live_error": reason})
        finally:
            if mpv_proc is not None and mpv_proc.poll() is None:
                mpv_proc.terminate()
                try:
                    mpv_proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    mpv_proc.kill()
                    mpv_proc.wait()
            if proc is not None:
                if proc.stdin:
                    try:
                        proc.stdin.close()
                    except (BrokenPipeError, OSError):
                        pass
                if proc.poll() is None:
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                        proc.wait()
            if audio_read_fd is not None:
                os.close(audio_read_fd)
            if audio_write_fd is not None:
                os.close(audio_write_fd)
            if not state["is_live"] and state["live_status"] != "ERROR":
                state.update({"live_status": "OFFLINE", "live_error": None})
        time.sleep(0.5)

def twitch_bot_loop():
    channel = os.environ.get("TWITCH_CHANNEL", "").strip().lower()
    token = os.environ.get("TWITCH_BOT_TOKEN", "").strip()
    app_url = os.environ.get("RENDER_EXTERNAL_URL", "").strip()
    if not channel or not token: return
    if not token.startswith("oauth:"): token = "oauth:" + token
    while True:
        try:
            s = socket.socket()
            s.connect(("irc.chat.twitch.tv", 6667))
            s.send(f"PASS {token}\\r\\nNICK {channel}\\r\\nJOIN #{channel}\\r\\n".encode("utf-8"))
            if app_url: s.send(f"PRIVMSG #{channel} :1vs1 Cyber Arena (45 Spiele) ist online! Mitspielen: {app_url}\\r\\n".encode("utf-8"))
            while True:
                resp = s.recv(2048).decode("utf-8", errors="ignore")
                if not resp: break
                if resp.startswith("PING"): s.send("PONG :tmi.twitch.tv\\r\\n".encode("utf-8"))
                low = resp.lower()
                if "!bot" in low and add_bot_player():
                    s.send(f"PRIVMSG #{channel} :CyberBot betritt die Arena!\\r\\n".encode("utf-8"))
                elif "!arena" in low or "!join" in low or "!spiel" in low:
                    s.send(f"PRIVMSG #{channel} :Hier klicken zum Mitspielen: {app_url}\\r\\n".encode("utf-8"))
        except Exception: time.sleep(5)

@app.route("/")
def index():
    with open("player.html", "r", encoding="utf-8") as f: return f.read()

@app.route("/admin")
def admin():
    with open("admin.html", "r", encoding="utf-8") as f: return f.read()

@app.route("/preview.jpg")
def preview():
    buf = io.BytesIO()
    render_image().save(buf, format="JPEG", quality=85)
    return Response(buf.getvalue(), mimetype="image/jpeg")

@app.route("/api/state")
def api_state():
    return jsonify({"status": state["status"], "game": state["game"], "game_data": state["game_data"], "round_num": state["round_num"], "is_live": state["is_live"], "live_status": state["live_status"], "live_error": state["live_error"], "music_url": state["music_url"], "music_status": state["music_status"], "music_error": state["music_error"], "player_count": len(state["players"])})

@app.route("/api/join", methods=["POST"])
def api_join():
    if len(state["players"]) >= 2: return jsonify({"error": "Arena ist voll!"})
    name = (request.json or {}).get("name", "Spieler")[:15].strip() or "Spieler"
    pid = str(uuid.uuid4())
    state["players"].append({"id": pid, "name": name, "score": 0, "is_bot": False})
    if len(state["players"]) == 2 and state["status"] == "WAITING":
        threading.Thread(target=game_loop, daemon=True).start()
    return jsonify({"id": pid})

@app.route("/api/bot", methods=["POST"])
def api_bot(): return jsonify({"ok": add_bot_player()})

@app.route("/api/action", methods=["POST"])
def api_action():
    data = request.json or {}
    idx = next((i for i, p in enumerate(state["players"]) if p["id"] == data.get("id")), -1)
    if idx != -1: process_action(idx, data.get("val"))
    return jsonify({"ok": True})

@app.route("/api/music", methods=["POST"])
def api_music():
    url = (request.json or {}).get("url", "")
    if not isinstance(url, str):
        return jsonify({"error": "Der YouTube-Link muss Text sein."}), 400
    url = url.strip()
    if url:
        try:
            validate_youtube_url(url)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        state.update({"music_url": url, "music_status": "READY", "music_error": None})
    else:
        state.update({"music_url": "", "music_status": "OFF", "music_error": None})
    state["stream_generation"] += 1
    if state["is_live"]:
        state["live_status"] = "STARTING"
    return jsonify({"ok": True, "url": state["music_url"], "music_status": state["music_status"]})

@app.route("/api/live", methods=["POST"])
def api_live():
    live = bool((request.json or {}).get("live"))
    if live and not os.environ.get("TWITCH_KEY", "").strip():
        state.update({"is_live": False, "live_status": "ERROR", "live_error": "TWITCH_KEY ist nicht konfiguriert."})
        return jsonify({"error": state["live_error"], "live_status": state["live_status"]}), 400
    state["is_live"] = live
    state.update({"live_status": "STARTING" if live else "STOPPING", "live_error": None})
    return jsonify({"ok": True})

@app.route("/api/reset", methods=["POST"])
def api_reset():
    reset_arena()
    return jsonify({"ok": True})

threading.Thread(target=stream_loop, daemon=True).start()
threading.Thread(target=twitch_bot_loop, daemon=True).start()
app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 7860)), threaded=True)
"""))
