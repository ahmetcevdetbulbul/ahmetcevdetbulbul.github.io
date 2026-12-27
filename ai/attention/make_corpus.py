# Writes sentences.txt: the last word can only be guessed by looking back at the animal.
import random

random.seed(3)
SETS = [
    ({"kedi": "miyavlar", "köpek": "havlar", "kuş": "öter", "inek": "böğürür",
      "aslan": "kükrer", "at": "kişner", "koyun": "meler"},
     ["bugün", "sabah", "akşam", "bahçede", "evde", "yine", "sessizce", "uzakta"], "{a} {middle}"),
    ({"cat": "meow", "dog": "woof", "bird": "tweet", "cow": "moo",
      "lion": "roar", "horse": "neigh", "sheep": "baa"},
     ["today", "outside", "again", "now", "here", "often", "softly", "there"], "the {a} {middle} says"),
]
lines = []
for animals, fillers, shape in SETS:
    for _ in range(600):
        a = random.choice(list(animals))
        middle = " ".join(random.sample(fillers, random.randint(2, 4)))
        lines.append(shape.format(a=a, middle=middle) + " " + animals[a])
random.shuffle(lines)
open("sentences.txt", "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
