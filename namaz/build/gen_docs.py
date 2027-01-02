# -*- coding: utf-8 -*-
"""content.py + notes.py → build/speakers.json (DOCX үшін) және SCENARIO.md (не көрінеді, не жазылған, не айтылады).
Іске қосу: python3 namaz/build/gen_docs.py"""
import html, json, os, re, sys
from html.parser import HTMLParser
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content as C

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
HOOK, ANSWER = "Күніне бір сағат адамды қаншалықты биікке көтере алады?", "Күніне бір сағат адамды өмір бойы биіктетеді."
PARTS = [("Кіріспе", 1, 3), ("Таң · Намаз деген не?", 4, 6), ("Бесін · Дайындық және шақыру", 7, 10), ("Екінті · Намаздың іші", 11, 15),
         ("Ақшам · Уақыттар", 16, 18), ("Құптан · Жемісі", 19, 23), ("Қорытынды", 24, 25)]
OURS = [("3", "Бес саты – презентацияның құрылымы. Кітаптың тараулары басқаша аталады."), ("8", "Ақша, үй, тәж, көлік – «дүние» сөзінің бейнесі. Төртінші сатыға ешкім шықпайды."),
        ("12", "Ағаш кітапта аталады. Жылқы мен тасбақа – «белі иілген» және «жүзін жерге қаратып жүрген» мақұлықтарға біздің мысалымыз."),
        ("14", "Қапшық мысалы кітаптан (77-бет). Қарбыз сатып алған екінші адамды біз қостық."), ("19", "«Қорған» (235-бет) мен «бес бөлік» (244-бет) кітапта бөлек айтылған. Бес мұнара етіп біріктірген – біз."),
        ("21", "Жиырма жеті тастан тұратын арка."), ("24", "35 = 5 × 7 және 1825 = 5 × 365 есебі.")]


class Txt(HTMLParser):
    """Сахна элементінің көрінетін мәтіні: дәйексөз бөлек, қалғаны тізіммен."""
    def __init__(s): super().__init__(); s.out, s.q, s.cap, s.mode = [], "", "", None
    def handle_starttag(s, t, a):
        if t == "blockquote": s.mode = "q"
        elif t == "figcaption": s.mode = "c"
    def handle_endtag(s, t):
        if t in ("blockquote", "figcaption"): s.mode = None
    def handle_data(s, d):
        d = re.sub(r"\s+", " ", d)
        if s.mode == "q": s.q += d
        elif s.mode == "c": s.cap += re.sub(r"^(\d+-бет)$", r", \1", d.strip()) if re.fullmatch(r"\s*\d+-бет\s*", d) else d
        elif d.strip(): s.out.append(d.strip())


def screen(s):
    heads, quotes, labels = [], [], []
    for b in s["body"]:
        p = Txt(); p.feed(b)
        if p.q: quotes.append((p.q.strip(), re.sub(r"\s+,", ",", re.sub(r"\s+", " ", p.cap)).strip()))
        elif b.lstrip().startswith("<h"): heads.append(" ".join(p.out))
        elif 'class="num' in b: labels.append(re.search(r'data-to="(\d+)"', b).group(1))
        else: labels += [" – ".join(p.out)] if 'class="tag' in b else p.out
    return heads, quotes, [l for i, l in enumerate(labels) if l and l not in labels[:i]]


def main():
    out = {"title": "Намаз – ең ұлы ғибадат", "subtitle": "М. Фетхуллаһ Гүленнің «Ең ұлы ғибадат НАМАЗ» кітабының (Алматы, 2022) негізгі идеялары", "hook": HOOK, "answer": ANSWER,
           "wpm": C.WPM, "total": C.TOTAL, "ours": OURS, "faq": C.FAQ, "slides": []}
    part = lambda n: next(p for p, a, b in PARTS if a <= n <= b)
    for n, s in enumerate(C.S, 1):
        h, q, l = screen(s)
        out["slides"].append({"n": n, "part": part(n), "title": s["title"], "heads": h, "quotes": q, "labels": l, "shot": s["shot"], "tr": s["tr"], "say": s["notes"], "secs": s["secs"]})
    json.dump(out, open(os.path.join(HERE, "speakers.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    mm = C.mmss; L = [f"# «{out['title']}»: сценарий", "", f"{out['subtitle']}. {len(C.S)} слайд, ≈ {mm(C.TOTAL)} ({C.WPM} сөз/мин, кідірістер мен камера ұшуы қоса есептелген).", "",
        f"**Басты сұрақ** 2-слайдта қойылады: «{HOOK}» Жауабы 24-слайдта: «{ANSWER}»", "",
        "**Бір идея:** намаз – баспалдақ. Мұқабадағы алтын белгіде баспалдақ тұр, кітап ашылғанда ол бес алып сатыға айналады, кейіпкер сол сатылармен таңнан құптанға, балалықтан қарттыққа көтеріледі. Соңында баспалдақ кітаптан аспанға шығады.", "",
        "Тік жақшадағы сөз дауыстап оқылмайды: ол кідіріс, экрандағы сәт немесе дереккөз туралы ескерту.", "", "## Бөлімдер", "", "| Бөлім | Слайдтар | Уақыты |", "|---|---|---|"]
    for p, a, b in PARTS: L.append(f"| {p} | {a}–{b} | ≈ {mm(sum(x['secs'] for x in out['slides'] if a <= x['n'] <= b))} |")
    L += ["", "## Слайдтар", ""]; cur = None
    for x in out["slides"]:
        if x["part"] != cur: cur = x["part"]; L += [f"### {cur}", ""]
        L += [f"#### {x['n']}. {x['title']} · ≈ {mm(x['secs'])}", "", f"- **Камера:** {x['tr']}", f"- **Экранда:** {x['shot']}"]
        if x["heads"]: L.append("- **Тақырып:** " + " → ".join(x["heads"]))
        for q, c in x["quotes"]: L.append(f"- **Дәйексөз:** {q} ({c})")
        L += ["", *[p + "\n" for p in x["say"]]]
    L += ["## Кітапта жоқ, біз қосқан бейнелер", "", "| Слайд | Не |", "|---|---|", *[f"| {a} | {b} |" for a, b in OURS], "", "## Ықтимал сұрақтар", ""]
    for q, a in C.FAQ: L += [f"**{q}** {a}", ""]
    open(os.path.join(ROOT, "SCENARIO.md"), "w", encoding="utf-8").write("\n".join(L).rstrip() + "\n")
    print("SCENARIO.md, speakers.json:", len(C.S), "слайд,", mm(C.TOTAL))


if __name__ == "__main__": main()
