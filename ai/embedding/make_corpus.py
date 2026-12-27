# Writes words.txt: many short sentences in which words of the same kind appear
# in the same places, so that word vectors can discover the groups.
import random

random.seed(7)

TR = {
    "A": ["kedi", "köpek", "kuş", "at", "tavşan", "aslan"],
    "F": ["ekmek", "elma", "peynir", "çorba", "pilav", "muz"],
    "D": ["su", "süt", "çay", "kahve", "ayran"],
    "P": ["annem", "babam", "kardeşim", "dedem", "teyzem"],
    "C": ["kırmızı", "mavi", "yeşil", "sarı", "beyaz"],
    "V": ["araba", "tren", "uçak", "gemi", "otobüs"],
}
EN = {
    "A": ["cat", "dog", "bird", "horse", "rabbit", "lion"],
    "F": ["bread", "apple", "cheese", "soup", "rice", "banana"],
    "D": ["water", "milk", "tea", "coffee", "juice"],
    "P": ["mother", "father", "brother", "grandpa", "aunt"],
    "C": ["red", "blue", "green", "yellow", "white"],
    "V": ["car", "train", "plane", "ship", "bus"],
}
T_TR = ["küçük {A} bahçede uyuyor", "{A} ormanda koşuyor", "aç {A} {F} yiyor", "{A} {D} içiyor",
        "{P} {F} yiyor", "{P} sıcak {D} içiyor", "taze {F} çok lezzetli", "bir bardak {D} istiyorum",
        "{C} {V} hızlı gidiyor", "{V} yolda duruyor", "{P} {V} ile geliyor", "{C} renk çok güzel",
        "{P} {A} besliyor"]
T_EN = ["the little {A} sleeps in the garden", "the {A} runs in the forest", "the hungry {A} eats {F}",
        "the {A} drinks {D}", "my {P} eats {F}", "my {P} drinks hot {D}", "fresh {F} is very tasty",
        "a glass of {D} please", "the {C} {V} goes fast", "the {V} waits on the road",
        "my {P} comes by {V}", "the color {C} is very nice", "my {P} feeds the {A}"]

lines = []
for templates, groups in ((T_TR, TR), (T_EN, EN)):
    for _ in range(900):
        t = random.choice(templates)
        lines.append(t.format(**{k: random.choice(v) for k, v in groups.items()}))
random.shuffle(lines)
open("words.txt", "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
print(len(lines), "sentences")
