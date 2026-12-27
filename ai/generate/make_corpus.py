# Writes the text the small model learns from.
#   corpus.txt  every training sentence (not published, rebuilt by this script)
#   bpe.txt     each word of the corpus, from which the tokenizer is built
import random

random.seed(11)

TR_ANIMALS = {  # animal: (foods, sound)
    "kedi": (["balık", "süt"], "miyavlar"), "köpek": (["et", "kemik"], "havlar"),
    "kuş": (["yem", "tohum"], "öter"), "at": (["ot", "havuç"], "kişner"),
    "tavşan": (["havuç", "marul"], "zıplar"), "aslan": (["et"], "kükrer"),
    "inek": (["ot", "saman"], "böğürür"), "koyun": (["ot", "saman"], "meler"),
}
EN_ANIMALS = {
    "cat": (["fish", "milk"], "meow"), "dog": (["meat", "bones"], "woof"),
    "bird": (["seeds", "crumbs"], "tweet"), "horse": (["grass", "carrots"], "neigh"),
    "rabbit": (["carrots", "lettuce"], "hop"), "lion": (["meat"], "roar"),
    "cow": (["grass", "hay"], "moo"), "sheep": (["grass", "hay"], "baa"),
}
TR = {
    "adj": ["küçük", "büyük", "aç", "mutlu", "yaşlı", "yavru"],
    "place": ["bahçede", "evde", "ormanda", "parkta", "köyde"],
    "when": ["bugün", "sabah", "akşam", "her gün"],
    "who": ["annem", "babam", "kardeşim", "dedem", "teyzem", "arkadaşım"],
    "food": ["ekmek", "elma", "peynir", "çorba", "pilav", "muz"],
    "drink": ["su", "süt", "çay", "kahve", "ayran"],
    "colour": ["kırmızı", "mavi", "yeşil", "sarı", "beyaz"],
    "vehicle": ["araba", "tren", "uçak", "gemi", "otobüs"],
}
EN = {
    "adj": ["little", "big", "hungry", "happy", "old", "young"],
    "place": ["in the garden", "at home", "in the forest", "in the park", "in the village"],
    "when": ["today", "in the morning", "in the evening", "every day"],
    "who": ["mother", "father", "brother", "grandpa", "aunt", "friend"],
    "food": ["bread", "apples", "cheese", "soup", "rice", "bananas"],
    "drink": ["water", "milk", "tea", "coffee", "juice"],
    "colour": ["red", "blue", "green", "yellow", "white"],
    "vehicle": ["car", "train", "plane", "ship", "bus"],
}
T_TR = [
    "{adj} {animal} {place} uyuyor .", "{adj} {animal} {when} {place} koşuyor .",
    "{animal} {place} {meal} yiyor .", "{adj} {animal} acıktı , {meal} yedi .",
    "{animal} {sound} .", "{adj} {animal} {when} {sound} .", "{who} {animal} için {meal} getirdi .",
    "{who} {when} {food} yiyor .", "{who} sıcak {drink} içiyor .", "taze {food} çok lezzetli .",
    "bir bardak {drink} istiyorum .", "{colour} {vehicle} hızlı gidiyor .", "{vehicle} yolda duruyor .",
    "{who} {when} {vehicle} ile geliyor .", "{colour} renk çok güzel .",
]
T_EN = [
    "the {adj} {animal} sleeps {place} .", "the {adj} {animal} runs {place} {when} .",
    "the {animal} eats {meal} {place} .", "the {adj} {animal} was hungry , so it ate {meal} .",
    "the {animal} says {sound} .", "the {adj} {animal} says {sound} {when} .", "my {who} brought {meal} for the {animal} .",
    "my {who} eats {food} {when} .", "my {who} drinks hot {drink} .", "fresh {food} is very tasty .",
    "a glass of {drink} please .", "the {colour} {vehicle} goes fast .", "the {vehicle} waits on the road .",
    "my {who} comes by {vehicle} {when} .", "the colour {colour} is very nice .",
]

lines = []
for templates, groups, animals in ((T_TR, TR, TR_ANIMALS), (T_EN, EN, EN_ANIMALS)):
    for _ in range(30000):
        name = random.choice(list(animals))
        foods, sound = animals[name]
        slots = {k: random.choice(v) for k, v in groups.items()}
        slots.update(animal=name, meal=random.choice(foods), sound=sound)
        lines.append(random.choice(templates).format(**slots))
random.shuffle(lines)

words = sorted({w for line in lines for w in line.split() if w not in ".,"})
open("corpus.txt", "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
# twice, so that every pair inside a word repeats and can be merged
open("bpe.txt", "w", encoding="utf-8", newline="\n").write((" ".join(words) + " . , . ,\n") * 2)
print(len(lines), "sentences,", len(words), "words")
