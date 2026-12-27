# Writes sentences.txt: the small text the browser learns from while you watch.
import random

random.seed(5)
TR = {"kedi": ("süt", "miyavlar"), "köpek": ("kemik", "havlar"), "kuş": ("yem", "öter"),
      "inek": ("ot", "böğürür"), "aslan": ("et", "kükrer"), "koyun": ("saman", "meler")}
EN = {"cat": ("milk", "meow"), "dog": ("bones", "woof"), "bird": ("seeds", "tweet"),
      "cow": ("grass", "moo"), "lion": ("meat", "roar"), "sheep": ("hay", "baa")}
T_TR = ["küçük {a} {place} uyuyor .", "{a} {food} yiyor .", "{a} {sound} .", "aç {a} {place} {food} yiyor ."]
T_EN = ["the little {a} sleeps {place} .", "the {a} eats {food} .", "the {a} says {sound} .",
        "the hungry {a} eats {food} {place} ."]
lines = []
for animals, templates, places in ((TR, T_TR, ["bahçede", "evde", "parkta", "köyde"]),
                                   (EN, T_EN, ["outside", "inside", "there", "here"])):
    for _ in range(600):
        a = random.choice(list(animals))
        food, sound = animals[a]
        lines.append(random.choice(templates).format(a=a, food=food, sound=sound, place=random.choice(places)))
random.shuffle(lines)
open("sentences.txt", "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
print(len(set(lines)), "different sentences")
