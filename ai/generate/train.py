# Trains the small GPT on the graphics card and writes weights.bin.
#   python make_corpus.py ; node encode.js ; python train.py
import json, random, struct
import torch, torch.nn as nn, torch.nn.functional as F

CONTEXT, DIM, HEADS, LAYERS, STEPS, BATCH = 32, 64, 4, 2, 6000, 128
torch.manual_seed(1)
random.seed(1)
device = "cuda" if torch.cuda.is_available() else "cpu"

data = json.load(open("ids.json"))
vocab, dot = data["vocab"], data["dot"]
cut = int(0.98 * len(data["sentences"]))


def stream(sentences):
    out, starts = [dot], []
    for s in sentences:
        starts.append(len(out) - 1)          # the "." before the sentence
        out += s
    return torch.tensor(out), [i for i in starts if i + CONTEXT + 1 < len(out)]


train_data, held_out = stream(data["sentences"][:cut]), stream(data["sentences"][cut:])


def batch(part):
    tokens, starts = part
    at = random.choices(starts, k=BATCH)
    x = torch.stack([tokens[i:i + CONTEXT] for i in at])
    y = torch.stack([tokens[i + 1:i + CONTEXT + 1] for i in at])
    return x.to(device), y.to(device)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(DIM), nn.LayerNorm(DIM)
        self.qkv, self.out = nn.Linear(DIM, 3 * DIM), nn.Linear(DIM, DIM)
        self.up, self.down = nn.Linear(DIM, 4 * DIM), nn.Linear(4 * DIM, DIM)

    def forward(self, x):
        b, n, _ = x.shape
        q, k, v = (t.view(b, n, HEADS, -1).transpose(1, 2) for t in self.qkv(self.norm1(x)).chunk(3, -1))
        mixed = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.out(mixed.transpose(1, 2).reshape(b, n, DIM))
        return x + self.down(F.gelu(self.up(self.norm2(x))))


class GPT(nn.Module):
    def __init__(self):
        super().__init__()
        self.words, self.positions = nn.Embedding(vocab, DIM), nn.Embedding(CONTEXT, DIM)
        self.blocks = nn.ModuleList(Block() for _ in range(LAYERS))
        self.norm = nn.LayerNorm(DIM)
        for p in self.parameters():
            if p.dim() == 2:
                nn.init.normal_(p, std=0.02)

    def forward(self, ids):
        x = self.words(ids) + self.positions.weight[:ids.shape[1]]
        for block in self.blocks:
            x = block(x)
        return self.norm(x) @ self.words.weight.T      # tied weights


model = GPT().to(device)
print(sum(p.numel() for p in model.parameters()), "parameters on", device)
optimiser = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.05)
schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, 3e-3, total_steps=STEPS, pct_start=0.1)
history = []
for step in range(STEPS + 1):
    if step % 250 == 0:
        with torch.no_grad():
            x, y = batch(held_out)
            loss = F.cross_entropy(model(x).reshape(-1, vocab), y.reshape(-1)).item()
        history.append([step, round(loss, 4)])
        print("step", step, "held-out loss", round(loss, 3))
    if step == STEPS:
        break
    x, y = batch(train_data)
    loss = F.cross_entropy(model(x).reshape(-1, vocab), y.reshape(-1))
    optimiser.zero_grad()
    loss.backward()
    optimiser.step()
    schedule.step()


def numbers(t):
    return t.detach().cpu().float().numpy().tobytes()


def linear(layer):          # C++ multiplies a row vector from the left: transpose
    return numbers(layer.weight.T.contiguous()) + numbers(layer.bias)


def norm(layer):
    return numbers(layer.weight) + numbers(layer.bias)


with open("weights.bin", "wb") as f:
    f.write(struct.pack("<6i", 0x54504731, vocab, CONTEXT, DIM, HEADS, LAYERS))
    f.write(numbers(model.words.weight) + numbers(model.positions.weight))
    for b in model.blocks:
        f.write(norm(b.norm1) + linear(b.qkv) + linear(b.out) + norm(b.norm2) + linear(b.up) + linear(b.down))
    f.write(norm(model.norm))
json.dump(history, open("history.json", "w"))

# reference numbers so test.js can compare the C++ forward pass with this one
with torch.no_grad():
    logits = model(torch.tensor([[dot] + data["sentences"][-1]], device=device))[0, -1].cpu().tolist()
json.dump({"prompt": data["prompt"], "logits": logits}, open("check.json", "w"))
