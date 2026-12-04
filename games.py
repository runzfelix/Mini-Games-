    <script>
        let myId = null, lastKey = "";
        async function post(url, data) {
            const res = await fetch(url, { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data) });
            return await res.json();
        }
        async function joinGame() {
            const name = document.getElementById("uname").value.trim() || "Spieler";
            const res = await post("/api/join", { name });
            if (res.error) { document.getElementById("err").innerText = res.error; return; }
            myId = res.id;
            document.getElementById("join-box").classList.add("hidden");
            document.getElementById("game-box").classList.remove("hidden");
        }
        async function addBot() { await post("/api/bot", {}); }
        async function act(val) { await post("/api/action", { id: myId, val }); }

        setInterval(async () => {
            if (!myId) return;
            const d = await (await fetch("/api/state")).json();
            const st = document.getElementById("status-txt"), c = document.getElementById("controls");
            document.getElementById("bot-btn").classList.toggle("hidden", !(d.status === "WAITING" && d.player_count === 1));

            const actionGames = ["KLICKER", "TAUZIEHEN", "ZEITBOMBE", "LASER_SCHUSS", "METEORIT", "STOPPUHR"];
            const key = d.status + "|" + d.game + "|" + (d.game_data.go || "") + "|" + (d.game_data.q || "");
            if (d.status !== "PLAYING" || !actionGames.includes(d.game)) {
                if (key === lastKey) return;
            }
            lastKey = key;

            if (d.status === "WAITING") { c.innerHTML = ""; st.innerText = "Warte auf Herausforderer..."; }
            else if (d.status === "COUNTDOWN") { c.innerHTML = ""; st.innerText = "Gleich: " + d.game; }
            else if (d.status === "PLAYING") {
                st.innerText = d.game + (d.game_data.q ? " • " + d.game_data.q : "");
                if (d.game === "REAKTION" || d.game === "FALSCH_ALARM") {
                    c.innerHTML = `<button class="big" style="background:${d.game_data.go ? '#22c55e' : '#ef4444'};color:#fff" onclick="act('GO')">${d.game_data.go ? 'JETZT!' : 'WARTEN...'}</button>`;
                } else if (d.game === "LASER_SCHUSS") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" style="background:#22c55e;color:#fff" onclick="act('FIRE')">JETZT FEUERN!</button>`;
                } else if (d.game === "METEORIT") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" style="background:#38bdf8" onclick="act('SHIELD')">SCHILD AKTIVIEREN!</button>`;
                } else if (d.game === "TAUZIEHEN") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" onclick="act('PULL')">ZIEHEN! (TAPPEN)</button>`;
                } else if (d.game === "ZEITBOMBE") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" style="background:#ef4444;color:#fff" onclick="act('PASS')">BOMBE WERFEN!</button>`;
                } else if (d.game === "STOPPUHR") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" style="background:#38bdf8" onclick="act('STOP')">STOPP BEI 3.0s!</button>`;
                } else if (d.game === "KLICKER") {
                    if (!document.getElementById("abtn")) c.innerHTML = `<button id="abtn" class="big" onclick="act('CLICK')">KLICK!</button>`;
                } else if (d.game === "ZAHLEN") {
                    let h = '<div class="grid-5">';
                    for (let i = 1; i <= 10; i++) h += `<button onclick="act(${i})">${i}</button>`;
                    c.innerHTML = h + '</div>';
                } else if (d.game_data.opts) {
                    let h = '<div class="' + (d.game_data.opts.length === 4 ? 'grid-2' : '') + '">';
                    d.game_data.opts.forEach(o => h += `<button onclick="act('${o}')">${o}</button>`);
                    c.innerHTML = h + '</div>';
                }
            } else {
                c.innerHTML = "";
                st.innerText = d.game_data.info || "Runde beendet!";
            }
        }, 250);
    </script>
</body>
</html>
    if g == "MATHE":
        a, b = random.randint(12, 48), random.randint(11, 39)
        ans = str(a + b)
        opts = list({ans, str(a+b+2), str(a+b-2), str(a+b+10)})
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"{a} + {b} = ?", "ans": ans, "opts": opts, "info": "Schnell rechnen!"}
    if g == "GLEICHUNG":
        x, b = random.randint(4, 18), random.randint(5, 20)
        ans = str(x)
        opts = list({ans, str(x+1), str(x-1), str(x+3)})
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"X + {b} = {x + b}", "ans": ans, "opts": opts, "info": "Was ist X?"}
    if g == "GROESSER":
        a, b = random.randint(15, 85), random.randint(15, 85)
        while a == b: b = random.randint(15, 85)
        return {"type": "QUIZ", "q": f"{a}   oder   {b}", "ans": str(max(a, b)), "opts": [str(a), str(b)], "info": "Welche Zahl ist GRÖSSER?"}
    if g == "REIHE":
        start, step = random.randint(2, 6), random.randint(3, 7)
        ans = str(start + 3 * step)
        opts = list({ans, str(int(ans)+step), str(int(ans)-2), str(int(ans)+1)})
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"{start}, {start+step}, {start+2*step}, ?", "ans": ans, "opts": opts, "info": "Setze die Reihe fort!"}
    if g == "ROEMISCH":
        q, ans = random.choice([("VII", "7"), ("XII", "12"), ("XIV", "14"), ("XIX", "19"), ("XXV", "25"), ("XL", "40")])
        opts = list({ans, "9", "16", "21", "30"})[:4]
        if ans not in opts: opts[0] = ans
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"Römisch: {q}", "ans": ans, "opts": opts, "info": "Welche Zahl ist das?"}
    if g == "FARBEN":
        cols = [("ROT", (239, 68, 68)), ("BLAU", (56, 189, 248)), ("GRÜN", (34, 197, 94)), ("GELB", (250, 204, 21))]
        w, _ = random.choice(cols)
        ink, rgb = random.choice(cols)
        return {"type": "QUIZ", "q": w, "q_color": rgb, "ans": ink, "opts": [c[0] for c in cols], "info": "Tippe die SCHRIFTFARBE!"}
    if g == "ANDERES":
        a, b = random.choice([("O", "0"), ("M", "N"), ("E", "F"), ("B", "8"), ("V", "W")])
        pos = random.randint(0, 3)
        opts = [f"{a}{a}{a}" for _ in range(4)]
        opts[pos] = f"{a}{b}{a}"
        return {"type": "QUIZ", "q": "Finde den Ausreißer!", "ans": opts[pos], "opts": opts, "info": "Welches Kürzel ist anders?"}
    if g == "ZAEHLEN":
        cnt = random.randint(4, 9)
        ans = str(cnt)
        opts = list({ans, str(cnt-1), str(cnt+1), str(cnt+2)})
        random.shuffle(opts)
        return {"type": "QUIZ", "q": "* " * cnt, "q_color": (250, 204, 21), "ans": ans, "opts": opts, "info": "Wie viele Sterne siehst du?"}
    if g == "PFEIL":
        shown, opp = random.choice([("LINKS", "RECHTS"), ("RECHTS", "LINKS"), ("OBEN", "UNTEN"), ("UNTEN", "OBEN")])
        return {"type": "QUIZ", "q": f"Pfeil: {shown}", "ans": opp, "opts": ["LINKS", "RECHTS", "OBEN", "UNTEN"], "info": "Tippe das GEGENTEIL!"}
    if g == "SPIEGEL":
        code = str(random.randint(123, 987))
        rev = code[::-1]
        opts = list({rev, code, str(int(rev)+11), str(int(rev)-10)})
        while len(opts) < 4: opts.append(str(random.randint(100, 999)))
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"Spiegel: {code}", "ans": rev, "opts": opts, "info": "Wie lautet die Zahl rückwärts?"}
    if g == "WORT":
        words = [("TWITCH", "HCTIWT"), ("GAMING", "GNIMAG"), ("ARENA", "ANERA"), ("SIEGER", "REGEIS"), ("STREAM", "MAERTS")]
        ans, scr = random.choice(words)
        opts = [w[0] for w in random.sample(words, 4)]
        if ans not in opts: opts[0] = ans
        random.shuffle(opts)
        return {"type": "QUIZ", "q": scr, "ans": ans, "opts": opts, "info": "Entziffere das Wort!"}
    if g == "LUECKE":
        q, ans, opts = random.choice([("Hund und ___", "KATZE", ["KATZE", "AUTO", "TISCH", "STEIN"]), ("Tag und ___", "NACHT", ["NACHT", "BAUM", "BROT", "GLAS"]), ("Feuer und ___", "WASSER", ["WASSER", "STUHL", "BUCH", "SCHUH"])])
        random.shuffle(opts)
        return {"type": "QUIZ", "q": q, "ans": ans, "opts": opts, "info": "Was passt in die Lücke?"}
    if g == "HAUPTSTADT":
        caps = [("Deutschland", "Berlin"), ("Frankreich", "Paris"), ("Italien", "Rom"), ("Spanien", "Madrid"), ("Japan", "Tokio")]
        land, ans = random.choice(caps)
        opts = [c[1] for c in random.sample(caps, 4)]
        if ans not in opts: opts[0] = ans
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"Hauptstadt: {land}", "ans": ans, "opts": opts, "info": "Wähle die Hauptstadt!"}
    if g == "GEGENTEIL":
        opps = [("KALT", "HEISS"), ("SCHNELL", "LANGSAM"), ("HELL", "DUNKEL"), ("GROSS", "KLEIN")]
        q, ans = random.choice(opps)
        opts = [o[1] for o in opps]
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"Gegenteil: {q}", "ans": ans, "opts": opts, "info": "Was ist das Gegenteil?"}
    if g == "RECHTSCHREIBUNG":
        ok, bad = random.choice([("Rhythmus", "Rhytmus"), ("Standard", "Standart"), ("Lizenz", "Lizens"), ("Maschine", "Maschiene")])
        opts = [ok, bad]
        random.shuffle(opts)
        return {"type": "QUIZ", "q": "Was ist richtig?", "ans": ok, "opts": opts, "info": "Tippe die korrekte Schreibweise!"}
    if g == "SSP":
        return {"type": "SSP", "choices": {}, "opts": ["Schere", "Stein", "Papier"], "info": "Schere, Stein oder Papier!"}
    if g == "ZAHLEN":
        return {"type": "ZAHLEN", "target": random.randint(1, 10), "guesses": {}, "info": "Wähle eine Zahl von 1 bis 10!"}
    if g == "HOCHTIEF":
        s = random.randint(3, 8)
        n = random.choice([x for x in range(1, 11) if x != s])
        return {"type": "QUIZ", "q": f"Startzahl: {s}", "ans": "HÖHER" if n > s else "TIEFER", "opts": ["HÖHER", "TIEFER"], "info": f"Nächste Zahl ({n}) höher oder tiefer?"}
    if g == "MUENZE":
        return {"type": "QUIZ", "q": "Münze fliegt!", "ans": random.choice(["KOPF", "ZAHL"]), "opts": ["KOPF", "ZAHL"], "info": "Kopf oder Zahl?"}
    if g == "TUER":
        doors = ["TÜR 1", "TÜR 2", "TÜR 3", "TÜR 4"]
        return {"type": "QUIZ", "q": "Finde den Ausgang!", "ans": random.choice(doors), "opts": doors, "info": "Hinter einer Tür ist der Punkt!"}
    if g == "BOMBE":
        wires = ["ROT", "BLAU", "GRÜN", "GELB"]
        ans = random.choice(wires)
        return {"type": "QUIZ", "q": f"Kappe: {ans}", "q_color": (251, 113, 133), "ans": ans, "opts": wires, "info": "Entschärfe die Bombe!"}
    if g == "TRESOR":
        code = str(random.randint(100, 999))
        opts = list({code, str(int(code)+10), str(int(code)-10), str(int(code)+1)})
        while len(opts) < 4: opts.append(str(random.randint(100, 999)))
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"PIN: {code}", "ans": code, "opts": opts, "info": "Knacke den Tresor!"}
    if g == "SCHLUESSEL":
        keys = ["GOLD", "SILBER", "BRONZE", "EISEN"]
        ans = random.choice(keys)
        return {"type": "QUIZ", "q": f"Nimm: {ans}", "ans": ans, "opts": keys, "info": "Öffne die Truhe!"}
    if g == "LASER":
        safe = random.choice(["LINKS", "MITTE", "RECHTS"])
        return {"type": "QUIZ", "q": f"Sicher: {safe}", "q_color": (56, 189, 248), "ans": safe, "opts": ["LINKS", "MITTE", "RECHTS"], "info": "Weiche dem Laser aus!"}
    if g == "SCHILD":
        return {"type": "QUIZ", "q": "ACHTUNG ANGRIFF!", "q_color": (250, 204, 21), "ans": "SCHILD", "opts": ["SCHILD", "SCHLAFEN", "TANZEN", "WARTEN"], "info": "Blocke den Treffer!"}
    if g == "MERK_ZAHL":
        c = str(random.randint(1000, 9999))
        opts = list({c, str(int(c)+100), str(int(c)-10), str(int(c)+1)})
        while len(opts) < 4: opts.append(str(random.randint(1000, 9999)))
        random.shuffle(opts)
        return {"type": "QUIZ", "q": f"Code: {c}", "ans": c, "opts": opts, "info": "Tippe den 4-stelligen Code!"}
    if g == "MERK_FARBE":
        combo = ["ROT-BLAU", "GRÜN-GELB", "BLAU-GELB", "ROT-GRÜN"]
        ans = random.choice(combo)
        return {"type": "QUIZ", "q": ans, "ans": ans, "opts": combo, "info": "Wähle die gleiche Kombi!"}
    if g == "WAS_FEHLT":
        return {"type": "QUIZ", "q": "1, 2, 4, 5", "ans": "3", "opts": ["2", "3", "4", "6"], "info": "Welche Zahl fehlt?"}
    if g == "UMKEHREN":
        w = random.choice([("ABC", "CBA"), ("123", "321"), ("XYZ", "ZYX")])
        return {"type": "QUIZ", "q": f"Rückwärts: {w[0]}", "ans": w[1], "opts": [w[1], w[0], "AAA", "000"], "info": "Drehe die Zeichen um!"}
    if g == "DOPPEL":
        return {"type": "QUIZ", "q": "Finde das Paar!", "ans": "77", "opts": ["77", "71", "17", "11"], "info": "Welche Zahl ist doppelt?"}
    if g == "WAHR_FALSCH":
        q, ans = random.choice([("Die Erde ist eine Scheibe", "FALSCH"), ("Wasser kocht bei 100 Grad", "WAHR"), ("Ein Jahr hat 12 Monate", "WAHR"), ("Fische können fliegen", "FALSCH")])
        return {"type": "QUIZ", "q": q, "ans": ans, "opts": ["WAHR", "FALSCH"], "info": "Wahr oder Falsch?"}
    if g == "TIERE":
        q, ans, opts = random.choice([("Schnellstes Landtier?", "Gepard", ["Gepard", "Löwe", "Pferd", "Hund"]), ("Größtes Säugetier?", "Blauwal", ["Blauwal", "Elefant", "Giraffe", "Nashorn"])])
        random.shuffle(opts)
        return {"type": "QUIZ", "q": q, "ans": ans, "opts": opts, "info": "Tier-Wissen!"}
    if g == "GAMING":
        q, ans, opts = random.choice([("Klempner von Nintendo?", "Mario", ["Mario", "Sonic", "Link", "Zelda"]), ("Klötzchen-Spiel?", "Minecraft", ["Minecraft", "FIFA", "Tetris", "Portal"])])
        random.shuffle(opts)
        return {"type": "QUIZ", "q": q, "ans": ans, "opts": opts, "info": "Gaming-Quiz!"}
    if g == "FILM":
        q, ans, opts = random.choice([("Zauberer mit Narbe?", "Harry Potter", ["Harry Potter", "Gandalf", "Frodo", "Merlin"]), ("Held in Fledermaus-Anzug?", "Batman", ["Batman", "Superman", "Iron Man", "Thor"])])
        random.shuffle(opts)
        return {"type": "QUIZ", "q": q, "ans": ans, "opts": opts, "info": "Film-Quiz!"}
    return {"type": "QUIZ", "q": "Kontinent von Deutschland?", "ans": "Europa", "opts": ["Europa", "Asien", "Afrika", "Amerika"], "info": "Erdkunde-Blitz!"}
""")

exec(GAMES_CODE)
