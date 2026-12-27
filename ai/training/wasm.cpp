// The functions the web page calls.
#include <map>
#include <set>
#include <sstream>
#include <emscripten/emscripten.h>
#include "train.cpp"
#include "../position/trace_position.h"

static std::string reply;
static std::vector<std::string> names;
static std::map<std::string, int> ids;
static std::vector<std::vector<int>> text, held;
static Model model;
static std::mt19937 rng;
static int steps = 0;

// sentences become [".", word, word, ..., "."]
static std::vector<int> read(const std::string& line) {
    std::istringstream in(line);
    std::vector<int> out{0};
    for (std::string w; in >> w && out.size() < CONTEXT;) {
        auto found = ids.find(w);
        if (found != ids.end()) out.push_back(found->second);
    }
    return out;
}

static std::vector<std::string> spell(const std::vector<int>& s) {
    std::vector<std::string> out;
    for (int id : s) out.push_back(names[id]);
    return out;
}

// loss on sentences the model is not trained on
static float heldLoss() {
    float loss = 0;
    for (const auto& s : held) {
        std::vector<int> input(s.begin(), s.end() - 1), target(s.begin() + 1, s.end());
        loss += crossEntropy(forward(model, input), target) / held.size();
        tape.clear();
    }
    return loss;
}

// continue a prompt by always taking the most likely word
static std::string write(const std::string& prompt) {
    std::vector<int> s = read(prompt);
    std::string out = prompt;
    while (s.size() < CONTEXT) {
        T logits = forward(model, s);
        tape.clear();
        float* last = logits->row(logits->rows - 1);
        int next = std::max_element(last, last + logits->cols) - last;
        out += " " + names[next];
        if (next == 0) break;
        s.push_back(next);
    }
    return out;
}

static std::string snapshot(float loss) {
    std::vector<std::string> samples;
    for (const char* p : {"kedi", "aç köpek", "the cat says", "the hungry lion"}) samples.push_back(write(p));
    return "{\"k\":\"train\"" + trace::num("step", steps) + ",\"loss\":" + trace::real(loss) +
           ",\"held\":" + trace::real(heldLoss()) + ",\"samples\":" + trace::list(samples) + "}";
}

extern "C" {

// Forget everything: new random weights.
EMSCRIPTEN_KEEPALIVE
const char* tn_reset(const char* corpus) {
    names = {"."};
    ids = {{".", 0}};
    text.clear();
    held.clear();
    rng.seed(3);
    steps = 0;
    std::istringstream lines(corpus);
    std::vector<std::string> all;
    for (std::string l; std::getline(lines, l);) {
        all.push_back(l);
        std::istringstream in(l);
        for (std::string w; in >> w;)
            if (ids.insert({w, (int)names.size()}).second) names.push_back(w);
    }
    // Keep 16 sentences aside for checking: their facts are trained on, but
    // never in this combination with a place.
    std::set<std::string> checking;
    for (const std::string& l : all) {
        bool placed = false;
        for (const char* place : {"bahçede", "evde", "parkta", "köyde", "outside", "inside", "there", "here"})
            placed = placed || l.find(std::string(" ") + place + " ") != std::string::npos;
        if (placed && checking.size() < 16) checking.insert(l);
    }
    for (const std::string& l : checking) held.push_back(read(l));
    for (const std::string& l : all)
        if (!checking.count(l)) text.push_back(read(l));
    model = create(names.size(), rng);
    float loss = heldLoss();
    reply = snapshot(loss);
    return reply.c_str();
}

// `count` training steps, then a report
EMSCRIPTEN_KEEPALIVE
const char* tn_train(int count, float rate) {
    float loss = 0;
    for (int i = 0; i < count; ++i) {
        std::vector<std::vector<int>> batch;
        for (int b = 0; b < 8; ++b) batch.push_back(text[rng() % text.size()]);
        loss += trainStep(model, batch, rate, ++steps) / count;
    }
    reply = snapshot(loss);
    return reply.c_str();
}

// A single step on one sentence, shown in slow motion. The model is changed.
EMSCRIPTEN_KEEPALIVE
const char* tn_one(const char* sentence, float rate) {
    std::vector<int> s = read(std::string(sentence) + " .");
    trace::events.clear();
    if (s.size() > 2) {
        std::vector<int> input(s.begin(), s.end() - 1), target(s.begin() + 1, s.end());
        std::vector<float> before, after;
        T logits = forward(model, input);
        float loss = crossEntropy(logits, target, &before);
        trace::emit("forward", ",\"words\":" + trace::list(spell(input)) + ",\"next\":" + trace::list(spell(target)) +
                                   ",\"p\":" + trace::floats(before));
        trace::emit("loss", ",\"p\":" + trace::floats(before) + ",\"loss\":" + trace::real(loss));
        backward();

        // how strongly does each table want to change?
        std::vector<float> strength;
        for (T p : model.all()) {
            float sum = 0;
            for (float g : p->grad) sum += g * g;
            strength.push_back(std::sqrt(sum));
        }
        // and the weight that wants to change most, in the table of word vectors
        T w = model.words;
        std::vector<int> most(w->value.size());
        for (size_t i = 0; i < most.size(); ++i) most[i] = i;
        std::partial_sort(most.begin(), most.begin() + 4, most.end(),
                          [&](int a, int b) { return std::fabs(w->grad[a]) > std::fabs(w->grad[b]); });
        std::vector<std::string> owner;
        std::vector<float> old, grad, now;
        for (int i = 0; i < 4; ++i) {
            owner.push_back(names[most[i] / D] + " [" + std::to_string(most[i] % D) + "]");
            old.push_back(w->value[most[i]]);
            grad.push_back(w->grad[most[i]]);
        }
        trace::emit("backward", ",\"g\":" + trace::floats(strength));
        update(model, rate, ++steps);
        for (int i = 0; i < 4; ++i) now.push_back(w->value[most[i]]);
        trace::emit("update", ",\"who\":" + trace::list(owner) + ",\"old\":" + trace::floats(old) +
                                  ",\"grad\":" + trace::floats(grad) + ",\"now\":" + trace::floats(now));
        float again = crossEntropy(forward(model, input), target, &after);
        tape.clear();
        trace::emit("forward", ",\"words\":" + trace::list(spell(input)) + ",\"next\":" + trace::list(spell(target)) +
                                   ",\"p\":" + trace::floats(after) + ",\"was\":" + trace::floats(before) +
                                   ",\"loss\":" + trace::real(again) + ",\"before\":" + trace::real(loss));
    }
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

// Compares backpropagation with the slow definition of a gradient.
EMSCRIPTEN_KEEPALIVE
double tn_check() {
    std::vector<int> input(text[0].begin(), text[0].end() - 1), target(text[0].begin() + 1, text[0].end());
    auto loss = [&] { float l = crossEntropy(forward(model, input), target); tape.clear(); return l; };
    crossEntropy(forward(model, input), target);
    backward();
    double worst = 0;
    for (T p : model.all()) {
        // the entry with the largest gradient of this table
        size_t i = 0;
        for (size_t j = 0; j < p->grad.size(); ++j) if (std::fabs(p->grad[j]) > std::fabs(p->grad[i])) i = j;
        float keep = p->value[i];
        p->value[i] = keep + 0.01f; float up = loss();
        p->value[i] = keep - 0.01f; float down = loss();
        p->value[i] = keep;
        double numeric = (up - down) / 0.02, exact = p->grad[i];
        worst = std::max(worst, std::fabs(numeric - exact) / std::max(1e-3, std::fabs(exact)));
    }
    for (T p : model.all()) std::fill(p->grad.begin(), p->grad.end(), 0.0f);
    return worst;
}

}
