// The functions the web page calls.
#include <emscripten/emscripten.h>
#include "attention.cpp"
#include "toy.cpp"

static std::string reply;

extern "C" {

// Attention over the user's own token vectors. The three matrices are random
// here: this part shows the calculation, not a trained behaviour.
EMSCRIPTEN_KEEPALIVE
const char* att_run(const float* values, int count, int dim) {
    std::mt19937 rng(11);
    Head head{randomMatrix(dim, dim, 0.2f, rng), randomMatrix(dim, dim, 0.2f, rng), randomMatrix(dim, dim, 0.2f, rng)};
    Matrix x;
    for (int i = 0; i < count; ++i) x.emplace_back(values + i * dim, values + (i + 1) * dim);
    trace::events.clear();
    attention(head, x);
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

// Trains the toy model and reports how it looks at `examples` (one per line).
EMSCRIPTEN_KEEPALIVE
const char* att_train(const char* corpus, const char* examples) {
    std::map<std::string, int> ids;
    std::vector<std::string> names;
    auto read = [&](const std::string& line) {
        std::istringstream in(line);
        std::vector<int> out;
        for (std::string w; in >> w;) {
            auto found = ids.insert({w, static_cast<int>(ids.size())});
            if (found.second) names.push_back(w);
            out.push_back(found.first->second);
        }
        return out;
    };
    std::vector<std::vector<int>> text, shown;
    std::istringstream lines(corpus), wanted(examples);
    for (std::string l; std::getline(lines, l);) { auto s = read(l); if (s.size() > 1) text.push_back(s); }
    for (std::string l; std::getline(wanted, l);) { auto s = read(l); if (!s.empty()) shown.push_back(s); }

    std::mt19937 rng(5);
    const int size = static_cast<int>(names.size());
    Toy m{{randomMatrix(D, D, 0.2f, rng), randomMatrix(D, D, 0.2f, rng), randomMatrix(D, D, 0.2f, rng)},
          randomMatrix(size, D, 0.2f, rng), randomMatrix(MAXLEN, D, 0.2f, rng), randomMatrix(size, D, 0.1f, rng)};

    std::string out = "{\"events\":[";
    int done = 0;
    for (int goal : {0, 200, 500, 900, 1500, 2500, 4000, 7000, 12000, 20000}) {
        for (; done < goal; ++done) {
            std::vector<int> s = text[rng() % text.size()];
            int answer = s.back();
            s.pop_back();
            learn(m, s, answer, 0.05f);
        }
        out += std::string(goal ? "," : "") + "{\"k\":\"train\",\"step\":" + std::to_string(goal) + ",\"rows\":[";
        for (size_t i = 0; i < shown.size(); ++i) {
            std::vector<int> s = shown[i];
            int answer = s.back();
            s.pop_back();
            Forward f = forward(m, s);
            int best = static_cast<int>(std::max_element(f.probability.begin(), f.probability.end()) - f.probability.begin());
            std::vector<std::string> words;
            for (int id : s) words.push_back(names[id]);
            out += std::string(i ? "," : "") + "{\"words\":" + trace::list(words) + ",\"w\":" + trace::floats(f.weights) +
                   ",\"guess\":" + trace::str(names[best]) + ",\"p\":" + trace::real(f.probability[best]) +
                   ",\"answer\":" + trace::str(names[answer]) + "}";
        }
        out += "]}";
    }
    reply = out + "]}";
    return reply.c_str();
}

}
