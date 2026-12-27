// The functions the web page calls (train.py uses lm_encode too).
#include <cstring>
#include <sstream>
#include <emscripten/emscripten.h>
#include "../tokenizer/tokenizer.cpp"
#include "generate.cpp"

static std::string reply;
static Tokenizer tok;
static Model model;

// the tokenizer without trace events
static std::vector<int> quietEncode(const std::string& text) {
    bool was = trace::on;
    trace::on = false;
    std::vector<int> ids = encode(tok, text);
    trace::on = was;
    return ids;
}

// A sentence starts where the previous one ended, so "." opens the context.
static std::vector<int> start(const std::string& prompt) {
    std::vector<int> ids = quietEncode(".");
    for (int id : quietEncode(prompt)) ids.push_back(id);
    return ids;
}

static std::string readable(const std::vector<int>& ids) {
    std::string text;
    for (size_t i = 1; i < ids.size(); ++i) text += tok.vocab[ids[i]];
    for (size_t at; (at = text.find(SPACE)) != std::string::npos;) text.replace(at, SPACE.size(), " ");
    return text.empty() || text[0] != ' ' ? text : text.substr(1);
}

extern "C" {

EMSCRIPTEN_KEEPALIVE
int lm_tokenizer(const char* words, int merges) {
    tok = Tokenizer();
    trace::on = false;
    train(tok, words, merges);
    trace::on = true;
    trace::names = &tok.vocab;
    return static_cast<int>(tok.vocab.size());
}

// one line of token ids for every line of text (used while training)
EMSCRIPTEN_KEEPALIVE
const char* lm_encode(const char* text) {
    std::istringstream lines(text);
    reply.clear();
    for (std::string line; std::getline(lines, line);) {
        for (int id : quietEncode(line)) reply += std::to_string(id) + " ";
        reply += "\n";
    }
    return reply.c_str();
}

// weights.bin: six integers, then all numbers in the order train.py wrote them
EMSCRIPTEN_KEEPALIVE
int lm_load(const unsigned char* bytes, int length) {
    int head[6];
    if (length < (int)sizeof head) return 0;
    std::memcpy(head, bytes, sizeof head);
    const unsigned char* at = bytes + sizeof head;
    const unsigned char* end = bytes + length;
    bool ok = head[0] == 0x54504731 && head[1] == (int)tok.vocab.size();
    if (!ok) return 0;
    auto vector = [&](int n) {
        Vector v(n, 0.0f);
        if (at + n * 4 > end) ok = false;
        else { std::memcpy(v.data(), at, n * 4); at += n * 4; }
        return v;
    };
    auto matrix = [&](int rows, int cols) {
        Matrix m;
        for (int i = 0; i < rows; ++i) m.push_back(vector(cols));
        return m;
    };
    auto linear = [&](int in, int out) { Matrix w = matrix(in, out); return Linear{w, vector(out)}; };
    auto norm = [&](int n) { Vector s = vector(n); return Norm{s, vector(n)}; };

    model = Model();
    model.vocab = head[1]; model.context = head[2]; model.dim = head[3]; model.heads = head[4];
    int d = model.dim;
    model.words = matrix(model.vocab, d);
    model.positions = matrix(model.context, d);
    for (int i = 0; i < head[5]; ++i) {
        Layer l;
        l.norm1 = norm(d);
        l.qkv = linear(d, 3 * d);
        l.out = linear(d, d);
        l.norm2 = norm(d);
        l.up = linear(d, 4 * d);
        l.down = linear(4 * d, d);
        model.layers.push_back(l);
    }
    model.norm = norm(d);
    return ok && at == end;
}

EMSCRIPTEN_KEEPALIVE
const char* lm_generate(const char* prompt, float temperature, int k, int seed) {
    std::vector<int> ids = start(prompt);
    std::mt19937 rng(seed);
    trace::events.clear();
    trace::emit("ids", ",\"tokens\":" + trace::list(trace::spell(ids)));
    std::vector<int> out = generate(model, ids, quietEncode(".")[0], temperature, k, 16, rng);
    trace::emit("done", ",\"text\":" + trace::str(readable(out)) + trace::num("given", ids.size() - 1));
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

// the same prompt, three sentences at each of three temperatures
EMSCRIPTEN_KEEPALIVE
const char* lm_compare(const char* prompt, int k, int seed) {
    std::vector<int> ids = start(prompt);
    std::mt19937 rng(seed);
    int stop = quietEncode(".")[0];
    reply = "{\"events\":[";
    int row = 0;
    for (float t : {0.1f, 0.8f, 2.0f}) {
        std::vector<std::string> texts;
        trace::on = false;
        for (int i = 0; i < 3; ++i) texts.push_back(readable(generate(model, ids, stop, t, k, 16, rng)));
        trace::on = true;
        reply += std::string(row++ ? "," : "") + "{\"k\":\"softmax\",\"t\":" + trace::real(t) +
                 ",\"texts\":" + trace::list(texts) + "}";
    }
    reply += "]}";
    return reply.c_str();
}

// the raw logits after a prompt, to check the C++ against PyTorch
EMSCRIPTEN_KEEPALIVE
const char* lm_logits(const char* prompt) {
    reply = trace::floats(forward(model, start(prompt)));
    return reply.c_str();
}

}
