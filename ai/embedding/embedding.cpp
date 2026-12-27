// Embeddings: every token id owns a row of numbers (a vector). The rows start
// random and are learned with "skip-gram with negative sampling" (word2vec).
// Mikolov et al., 2013 - https://arxiv.org/abs/1310.4546
//
// Compiled to WebAssembly; the TRACE lines only report progress to the page.

#include <cmath>
#include <random>
#include <string>
#include <vector>
#include "trace_embedding.h"

using Sentences = std::vector<std::vector<int>>;   // sentences of token ids

struct Embedding {
    int size = 0;                  // number of tokens
    int dim = 0;                   // numbers per token
    std::vector<float> table;      // size x dim: the embedding matrix
    std::vector<float> context;    // second matrix, only used while training

    float* row(int id) { return &table[id * dim]; }
    float* contextRow(int id) { return &context[id * dim]; }
};

// Start with small random numbers: at first the vectors mean nothing.
Embedding create(int size, int dim, std::mt19937& rng) {
    Embedding e;                                                        //@start
    e.size = size;                                                      //@start
    e.dim = dim;                                                        //@start
    std::uniform_real_distribution<float> small(-0.5f / dim, 0.5f / dim);
    e.table.resize(size * dim);                                         //@start
    e.context.assign(size * dim, 0.0f);
    for (float& x : e.table) x = small(rng);                            //@start
    return e;
}

float dot(const float* a, const float* b, int n) {
    float sum = 0;
    for (int i = 0; i < n; ++i) sum += a[i] * b[i];
    return sum;
}

float sigmoid(float x) { return 1.0f / (1.0f + std::exp(-x)); }

// One training step. label 1: the two words really appear together.
//                    label 0: a random word, which should score low.
float trainPair(Embedding& e, int word, int other, int label, float rate) {
    float* v = e.row(word);
    float* u = e.contextRow(other);
    float predicted = sigmoid(dot(v, u, e.dim));                        //@pair
    float step = rate * (label - predicted);                            //@pair
    for (int i = 0; i < e.dim; ++i) {
        float old = v[i];
        v[i] += step * u[i];       // pull together (or push apart)     //@pair
        u[i] += step * old;                                             //@pair
    }
    return predicted;
}

// One pass over the text: each word learns from its neighbours.
void trainEpoch(Embedding& e, const Sentences& text, std::discrete_distribution<int>& random,
                std::mt19937& rng, float rate, int watch) {
    const int window = 2, negatives = 5;
    for (const std::vector<int>& sentence : text) {
        for (int i = 0; i < static_cast<int>(sentence.size()); ++i) {
            for (int j = i - window; j <= i + window; ++j) {
                if (j < 0 || j >= static_cast<int>(sentence.size()) || j == i) continue;
                int word = sentence[i], neighbour = sentence[j];        //@pair
                float before = sigmoid(dot(e.row(word), e.contextRow(neighbour), e.dim));
                trainPair(e, word, neighbour, 1, rate);                 //@pair
                for (int n = 0; n < negatives; ++n) {
                    int other = random(rng);      // a word picked by chance
                    if (other != neighbour) trainPair(e, word, other, 0, rate);
                }
                if (watch > 0) {
                    TRACE_PAIR(e, word, neighbour, before);
                    --watch;
                }
            }
        }
    }
}

// Random "negative" words are drawn in proportion to frequency^0.75.
std::discrete_distribution<int> negativeSampler(const Sentences& text, int size) {
    std::vector<double> weight(size, 0.0);
    for (const auto& sentence : text)
        for (int id : sentence) weight[id] += 1.0;
    for (double& w : weight) w = std::pow(w, 0.75);
    return std::discrete_distribution<int>(weight.begin(), weight.end());
}

Embedding train(const Sentences& text, int size, int dim, int epochs) {
    std::mt19937 rng(42);
    Embedding e = create(size, dim, rng);
    auto random = negativeSampler(text, size);
    TRACE_SNAPSHOT(e, 0);
    for (int epoch = 1; epoch <= epochs; ++epoch) {
        float rate = 0.05f * (1.0f - 0.9f * (epoch - 1) / epochs);
        trainEpoch(e, text, random, rng, rate, TRACE_WATCH(epoch));  //@epoch
        TRACE_SNAPSHOT(e, epoch);
    }
    return e;
}

// How alike two vectors are: 1 = same direction, 0 = unrelated.
float cosine(Embedding& e, int a, int b) {
    float len = std::sqrt(dot(e.row(a), e.row(a), e.dim) * dot(e.row(b), e.row(b), e.dim));
    return len > 0 ? dot(e.row(a), e.row(b), e.dim) / len : 0.0f;
}

// The embedding layer of a language model is only this: copy row number "id".
std::vector<std::vector<float>> lookup(Embedding& e, const std::vector<int>& ids) {
    std::vector<std::vector<float>> matrix;                             //@ids
    for (int id : ids) {
        std::vector<float> vector(e.row(id), e.row(id) + e.dim);        //@row
        matrix.push_back(vector);                                       //@row
        TRACE_ROW(e, id, vector);
    }
    return matrix;                                                      //@done
}
