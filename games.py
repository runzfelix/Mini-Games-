import random

ALL_GAMES = [
    "LASER_SCHUSS", "METEORIT", "TAUZIEHEN", "ZEITBOMBE", "KOMBO_KAMPF",
    "REAKTION", "FALSCH_ALARM", "KLICKER", "STOPPUHR", "FEUER",
    "MATHE", "GLEICHUNG", "GROESSER", "REIHE", "ROEMISCH",
    "FARBEN", "ANDERES", "ZAEHLEN", "PFEIL", "SPIEGEL",
    "WORT", "LUECKE", "HAUPTSTADT", "GEGENTEIL", "RECHTSCHREIBUNG",
    "SSP", "ZAHLEN", "HOCHTIEF", "MUENZE", "TUER",
    "BOMBE", "TRESOR", "SCHLUESSEL", "LASER", "SCHILD",
    "MERK_ZAHL", "MERK_FARBE", "WAS_FEHLT", "UMKEHREN", "DOPPEL",
    "WAHR_FALSCH", "TIERE", "GAMING", "FILM", "ERDKUNDE"
]

def qz(q, ans, opts, info, col=(255, 255, 255)):
    o = list(opts)
    random.shuffle(o)
    return {"type": "QUIZ", "q": q, "q_color": col, "ans": ans, "opts": o, "info": info}

def generate_round(g):
    if g == "LASER_SCHUSS": return {"type": "ACTION_SNIPER", "pos": 0.0, "dir": 1, "info": "Feuere genau in der grünen Mitte!"}
    if g == "METEORIT": return {"type": "ACTION_METEOR", "y": 180, "info": "Aktiviere den Schild kurz vor dem Einschlag!"}
    if g == "TAUZIEHEN": return {"type": "ACTION_TUG", "rope": 0, "info": "Ziehe die Energie-Kugel auf deine Seite!"}
    if g == "ZEITBOMBE": return {"type": "ACTION_BOMB", "holder": random.choice([0, 1]), "fuse": random.uniform(4.5, 7.5), "info": "Wirf die Bombe schnell zum Gegner!"}
    if g == "KOMBO_KAMPF":
        m = ["LINKS AUSWEICHEN", "RECHTS ROLLEN", "SCHILD BLOCK", "KONTER-SCHLAG"]
        a = random.choice(m)
        return qz(f"KAMPF: {a}!", a, m, "Führe den Action-Move zuerst aus!", (244, 63, 94))
    if g == "REAKTION": return {"type": "REAKTION", "go": False, "info": "Warte auf GRÜN..."}
    if g == "FALSCH_ALARM": return {"type": "REAKTION", "go": True, "q": "NICHT DRÜCKEN!", "q_color": (239, 68, 68), "trap": True, "info": "Falle! Finger weg vom     if g == "KLICKER": return {"type": "KLICKER", "clicks": list((0, 0)), "info": "Tippe so schnell du kannst (5 Sek)!"}
    if g == "KLICKER": return {"type": "KLICKER", "clicks": list((0, 0)), "info": "Tippe so schnell du kannst (5 Sek)!"}

    if g == "STOPPUHR": return {"type": "STOPPUHR", "info": "Drücke SOFORT bei 3.00 Sekunden!"}
    if g == "FEUER": return qz("FEUER AUSGEBROCHEN!", "WASSER", ["WASSER", "BENZIN", "PAPIER", "HOLZ"], "Lösche das Feuer sofort!", (249, 115, 22))
    if g == "MATHE":
        a, b = random.randint(12, 48), random.randint(11, 39)
        s = str(a + b)
        return qz(f"{a} + {b} = ?", s, {s, str(a+b+2), str(a+b-2), str(a+b+10)}, "Schnell rechnen!")
    if g == "GLEICHUNG":
        x, b = random.randint(4, 18), random.randint(5, 20)
        s = str(x)
        return qz(f"X + {b} = {x+b}", s, {s, str(x+1), str(x-1), str(x+3)}, "Was ist X?")
    if g == "GROESSER":
        a, b = random.randint(15, 85), random.randint(15, 85)
        while a == b: b = random.randint(15, 85)
        return qz(f"{a}  oder  {b}", str(max(a, b)), [str(a), str(b)], "Welche Zahl ist GRÖSSER?")
    if g == "REIHE":
        s, d = random.randint(2, 6), random.randint(3, 7)
        a = str(s + 3 * d)
        return qz(f"{s}, {s+d}, {s+2*d}, ?", a, {a, str(int(a)+d), str(int(a)-2), str(int(a)+1)}, "Setze die Reihe fort!")
    if g == "ROEMISCH":
        q, a = random.choice([("VII", "7"), ("XII", "12"), ("XIV", "14"), ("XIX", "19"), ("XXV", "25"), ("XL", "40")])
        return qz(f"Römisch: {q}", a, {a, "9", "16", "21"}, "Welche Zahl ist das?")
    if g == "FARBEN":
        c = [("ROT", (239, 68, 68)), ("BLAU", (56, 189, 248)), ("GRÜN", (34, 197, 94)), ("GELB", (250, 204, 21))]
        w, _ = random.choice(c)
        ink, rgb = random.choice(c)
        return qz(w, ink, [x[0] for x in c], "Tippe die SCHRIFTFARBE!", rgb)
    if g == "ANDERES":
        a, b = random.choice([("O", "0"), ("M", "N"), ("E", "F"), ("B", "8"), ("V", "W")])
        o = [f"{a}{a}{a}"] * 3 + [f"{a}{b}{a}"]
        return qz("Finde den Ausreißer!", f"{a}{b}{a}", o, "Welches Kürzel ist anders?")
    if g == "ZAEHLEN":
        n = random.randint(4, 9)
        return qz("* " * n, str(n), {str(n), str(n-1), str(n+1), str(n+2)}, "Wie viele Sterne?", (250, 204, 21))
    if g == "PFEIL":
        s, o = random.choice([("LINKS", "RECHTS"), ("RECHTS", "LINKS"), ("OBEN", "UNTEN"), ("UNTEN", "OBEN")])
        return qz(f"Pfeil: {s}", o, ["LINKS", "RECHTS", "OBEN", "UNTEN"], "Tippe das GEGENTEIL!")
    if g == "SPIEGEL":
        c = str(random.randint(123, 987))
        r = c[::-1]
        return qz(f"Spiegel: {c}", r, {r, c, str(int(r)+11), str(int(r)-10)}, "Zahl rückwärts?")
    if g == "WORT":
        w = [("TWITCH", "HCTIWT"), ("GAMING", "GNIMAG"), ("ARENA", "ANERA"), ("SIEGER", "REGEIS")]
        a, s = random.choice(w)
        return qz(s, a, [x[0] for x in w], "Entziffere das Wort!")
    if g == "LUECKE":
        q, a, o = random.choice([("Hund und ___", "KATZE", ["KATZE", "AUTO", "TISCH", "STEIN"]), ("Tag und ___", "NACHT", ["NACHT", "BAUM", "BROT", "GLAS"])])
        return qz(q, a, o, "Was passt in die Lücke?")
    if g == "HAUPTSTADT":
        c = [("Deutschland", "Berlin"), ("Frankreich", "Paris"), ("Italien", "Rom"), ("Spanien", "Madrid")]
        l, a = random.choice(c)
        return qz(f"Hauptstadt: {l}", a, [x[1] for x in c], "Wähle die Hauptstadt!")
    if g == "GEGENTEIL":
        p = [("KALT", "HEISS"), ("SCHNELL", "LANGSAM"), ("HELL", "DUNKEL"), ("GROSS", "KLEIN")]
        q, a = random.choice(p)
        return qz(f"Gegenteil: {q}", a, [x[1] for x in p], "Was ist das Gegenteil?")
    if g == "RECHTSCHREIBUNG":
        a, b = random.choice([("Rhythmus", "Rhytmus"), ("Standard", "Standart"), ("Lizenz", "Lizens")])
        return qz("Was ist richtig?", a, [a, b], "Korrekte Schreibweise!")
    if g == "SSP": return {"type": "SSP", "choices": {}, "opts": ["Schere", "Stein", "Papier"], "info": "Schere, Stein oder Papier!"}
    if g == "ZAHLEN": return {"type": "ZAHLEN", "target": random.randint(1, 10), "guesses": {}, "info": "Wähle eine Zahl von 1 bis 10!"}
    if g == "HOCHTIEF":
        s = random.randint(3, 8)
        n = random.choice([x for x in range(1, 11) if x != s])
        return qz(f"Startzahl: {s}", "HÖHER" if n > s else "TIEFER", ["HÖHER", "TIEFER"], f"Nächste Zahl ({n}) höher oder tiefer?")
    if g == "MUENZE": return qz("Münze fliegt!", random.choice(["KOPF", "ZAHL"]), ["KOPF", "ZAHL"], "Kopf oder Zahl?")
    if g == "TUER":
        d = ["TÜR 1", "TÜR 2", "TÜR 3", "TÜR 4"]
        return qz("Finde den Ausgang!", random.choice(d), d, "Hinter einer Tür ist der Punkt!")
    if g == "BOMBE":
        w = ["ROT", "BLAU", "GRÜN", "GELB"]
        a = random.choice(w)
        return qz(f"Kappe: {a}", a, w, "Entschärfe die Bombe!", (251, 113, 133))
    if g == "TRESOR":
        c = str(random.randint(100, 999))
        return qz(f"PIN: {c}", c, {c, str(int(c)+10), str(int(c)-10), str(int(c)+1)}, "Knacke den Tresor!")
    if g == "SCHLUESSEL":
        k = ["GOLD", "SILBER", "BRONZE", "EISEN"]
        a = random.choice(k)
        return qz(f"Nimm: {a}", a, k, "Öffne die Truhe!")
    if g == "LASER":
        s = random.choice(["LINKS", "MITTE", "RECHTS"])
        return qz(f"Sicher: {s}", s, ["LINKS", "MITTE", "RECHTS"], "Weiche dem Laser aus!", (56, 189, 248))
    if g == "SCHILD": return qz("ACHTUNG ANGRIFF!", "SCHILD", ["SCHILD", "SCHLAFEN", "TANZEN", "WARTEN"], "Blocke den Treffer!", (250, 204, 21))
    if g == "MERK_ZAHL":
        c = str(random.randint(1000, 9999))
        return qz(f"Code: {c}", c, {c, str(int(c)+100), str(int(c)-10), str(int(c)+1)}, "Tippe den 4-stelligen Code!")
    if g == "MERK_FARBE":
        c = ["ROT-BLAU", "GRÜN-GELB", "BLAU-GELB", "ROT-GRÜN"]
        a = random.choice(c)
        return qz(a, a, c, "Wähle die gleiche Kombi!")
    if g == "WAS_FEHLT": return qz("1, 2, 4, 5", "3", ["2", "3", "4", "6"], "Welche Zahl fehlt?")
    if g == "UMKEHREN":
        a, b = random.choice([("ABC", "CBA"), ("123", "321"), ("XYZ", "ZYX")])
        return qz(f"Rückwärts: {a}", b, [b, a, "AAA", "000"], "Drehe die Zeichen um!")
    if g == "DOPPEL": return qz("Finde das Paar!", "77", ["77", "71", "17", "11"], "Welche Zahl ist doppelt?")
    if g == "WAHR_FALSCH":
        q, a = random.choice([("Erde ist eine Scheibe", "FALSCH"), ("Wasser kocht bei 100 Grad", "WAHR"), ("Jahr hat 12 Monate", "WAHR")])
        return qz(q, a, ["WAHR", "FALSCH"], "Wahr oder Falsch?")
    if g == "TIERE": return qz("Schnellstes Landtier?", "Gepard", ["Gepard", "Löwe", "Pferd", "Hund"], "Tier-Wissen!")
    if g == "GAMING": return qz("Klempner von Nintendo?", "Mario", ["Mario", "Sonic", "Link", "Zelda"], "Gaming-Quiz!")
    if g == "FILM": return qz("Zauberer mit Narbe?", "Harry Potter", ["Harry Potter", "Gandalf", "Frodo", "Merlin"], "Film-Quiz!")
    return qz("Kontinent von Deutschland?", "Europa", ["Europa", "Asien", "Afrika", "Amerika"], "Erdkunde-Blitz!")
