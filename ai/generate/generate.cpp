// A complete small GPT that writes text: the trained weights are loaded from
// weights.bin and everything below runs in your browser.
//
//   tokens -> embedding + position -> Transformer blocks -> probabilities
//   -> pick one token -> append it -> start again
//
// GPT-2: https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf

#include <algorithm>
#include <cmath>
#include <random>
#include <string>
#include <vector>
#include "../attention/attention.cpp"
#include "trace_generate.h"

struct Linear { Matrix w; Vector b; };              // y = x*w + b
struct Norm   { Vector scale, shift; };
struct Layer  { Norm norm1, norm2; Linear qkv, out, up, down; };

struct Model {
    int vocab = 0, context = 0, dim = 0, heads = 0;
    Matrix words, positions;                        // the two embedding tables
    std::vector<Layer> layers;
    Norm norm;
};

Vector multiply(const Linear& l, const Vector& x) {
    Vector y = times(x, l.w);
    for (size_t i = 0; i < y.size(); ++i) y[i] += l.b[i];
    return y;
}

Vector normalise(const Norm& n, Vector x) {
    float mean = 0, variance = 0;
    for (float v : x) mean += v / x.size();
    for (float v : x) variance += (v - mean) * (v - mean) / x.size();
    for (size_t i = 0; i < x.size(); ++i)
        x[i] = (x[i] - mean) / std::sqrt(variance + 1e-5f) * n.scale[i] + n.shift[i];
    return x;
}

void attend(const Model& m, const Layer& layer, Matrix& x) {
    int n = x.size(), size = m.dim / m.heads;
    Matrix qkv;                                     // query, key and value side by side
    for (const Vector& token : x) qkv.push_back(multiply(layer.qkv, normalise(layer.norm1, token)));
    for (int i = 0; i < n; ++i) {
        Vector mixed(m.dim, 0.0f);
        for (int h = 0; h < m.heads; ++h) {
            Vector scores;
            for (int j = 0; j <= i; ++j) {          // only the past
                float s = 0;
                for (int d = 0; d < size; ++d) s += qkv[i][h * size + d] * qkv[j][m.dim + h * size + d];
                scores.push_back(s / std::sqrt(static_cast<float>(size)));
            }
            Vector weights = softmax(scores);
            for (int j = 0; j <= i; ++j)
                for (int d = 0; d < size; ++d) mixed[h * size + d] += weights[j] * qkv[j][2 * m.dim + h * size + d];
        }
        Vector change = multiply(layer.out, mixed);
        for (int d = 0; d < m.dim; ++d) x[i][d] += change[d];
    }
}

void think(const Layer& layer, Matrix& x) {
    for (Vector& token : x) {
        Vector hidden = multiply(layer.up, normalise(layer.norm2, token));
        for (float& v : hidden) v = 0.5f * v * (1.0f + std::erf(v / std::sqrt(2.0f)));   // GELU
        Vector change = multiply(layer.down, hidden);
        for (size_t d = 0; d < token.size(); ++d) token[d] += change[d];
    }
}

// The whole model: token ids in, one score (logit) per vocabulary entry out.
Vector forward(const Model& m, const std::vector<int>& ids) {
    Matrix x;                                                       //@forward
    for (size_t i = 0; i < ids.size(); ++i) {                       //@forward
        Vector token = m.words[ids[i]];                             //@forward
        for (int d = 0; d < m.dim; ++d) token[d] += m.positions[i][d];   //@forward
        x.push_back(token);                                         //@forward
    }
    for (const Layer& layer : m.layers) {                           //@forward
        attend(m, layer, x);                                        //@forward
        think(layer, x);                                            //@forward
    }
    Vector last = normalise(m.norm, x.back());   // only the last token predicts the next one  //@logits
    Vector logits;                                                  //@logits
    for (const Vector& word : m.words) logits.push_back(dot(word, last));  //@logits
    return logits;
}

// Temperature: below 1 the favourite gets even more likely, above 1 the choice flattens out.
Vector probabilities(const Vector& logits, float temperature) {
    Vector scaled = logits;
    for (float& v : scaled) v /= std::max(temperature, 0.01f);      //@softmax
    return softmax(scaled);                                         //@softmax
}

// Top-k: forget everything except the k most likely tokens.
Vector keepTop(Vector p, int k) {
    Vector sorted = p;                                              //@topk
    std::sort(sorted.rbegin(), sorted.rend());                      //@topk
    float limit = sorted[std::min<size_t>(k, p.size()) - 1], total = 0;   //@topk
    for (float& v : p) total += v = v >= limit ? v : 0.0f;          //@topk
    for (float& v : p) v /= total;                                  //@topk
    return p;
}

// Roll the dice: a likely token wins more often, but not always.
int sample(const Vector& p, float r) {
    int last = 0;
    for (size_t i = 0; i < p.size(); ++i) {                         //@pick
        if (p[i] <= 0) continue;                                    //@pick
        last = i;                                                   //@pick
        if ((r -= p[i]) <= 0) break;                                //@pick
    }
    return last;
}

std::vector<int> generate(const Model& m, std::vector<int> ids, int stop,
                          float temperature, int k, int count, std::mt19937& rng) {
    std::uniform_real_distribution<float> dice(0.0f, 1.0f);
    for (int step = 0; step < count; ++step) {                      //@ids
        std::vector<int> window(ids.end() - std::min<size_t>(ids.size(), m.context), ids.end());
        TRACE_FORWARD(step, window);
        Vector logits = forward(m, window);
        TRACE_LOGITS(step, logits);
        Vector p = probabilities(logits, temperature);
        TRACE_SOFTMAX(step, p);
        p = keepTop(p, k);
        TRACE_TOPK(step, p);
        float r = dice(rng);
        int next = sample(p, r);
        TRACE_PICK_TOKEN(step, next, r, p);
        ids.push_back(next);                                        //@pick
        if (next == stop) break;                  // the sentence is finished  //@done
    }
    return ids;
}
