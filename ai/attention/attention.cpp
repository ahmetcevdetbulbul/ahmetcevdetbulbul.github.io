// Self-attention: every token asks a question (query), every token offers a
// label (key) and a content (value). A token collects the values of the tokens
// whose keys match its query.
// Vaswani et al., 2017 - https://arxiv.org/abs/1706.03762
//
// Compiled to WebAssembly; the TRACE lines only report progress to the page.

#include <algorithm>
#include <cmath>
#include <random>
#include <vector>
#include "trace_attention.h"

using Vector = std::vector<float>;
using Matrix = std::vector<Vector>;   // one row per token

Matrix zeros(int rows, int cols) { return Matrix(rows, Vector(cols, 0.0f)); }

Matrix randomMatrix(int rows, int cols, float scale, std::mt19937& rng) {
    std::normal_distribution<float> n(0.0f, scale);
    Matrix m = zeros(rows, cols);
    for (Vector& row : m)
        for (float& x : row) x = n(rng);
    return m;
}

// row vector times matrix
Vector times(const Vector& x, const Matrix& w) {
    Vector out(w[0].size(), 0.0f);
    for (size_t i = 0; i < x.size(); ++i)
        for (size_t j = 0; j < out.size(); ++j) out[j] += x[i] * w[i][j];
    return out;
}

float dot(const Vector& a, const Vector& b) {
    float sum = 0;
    for (size_t i = 0; i < a.size(); ++i) sum += a[i] * b[i];
    return sum;
}

// Turns any numbers into positive weights that add up to 1.
Vector softmax(const Vector& x) {
    float top = *std::max_element(x.begin(), x.end()), total = 0;
    Vector p(x.size());
    for (size_t i = 0; i < x.size(); ++i) total += p[i] = std::exp(x[i] - top);  //@softmax
    for (float& v : p) v /= total;                                      //@softmax
    return p;
}

// ---- the attention layer ----
struct Head {
    Matrix wq, wk, wv;    // three learned matrices
};

Matrix attention(const Head& head, const Matrix& x) {
    Matrix q, k, v, out;
    for (const Vector& token : x) {
        q.push_back(times(token, head.wq));                             //@project
        k.push_back(times(token, head.wk));                             //@project
        v.push_back(times(token, head.wv));                             //@project
    }
    TRACE_PROJECT(q, k, v);
    float scale = std::sqrt(static_cast<float>(q[0].size()));

    for (size_t i = 0; i < x.size(); ++i) {
        Vector scores;                                                  //@score
        for (size_t j = 0; j <= i; ++j)   // only itself and the past   //@score
            scores.push_back(dot(q[i], k[j]) / scale);                  //@score
        TRACE_SCORE(i, scores);
        Vector weights = softmax(scores);
        TRACE_SOFTMAX(i, weights);
        Vector mixed(v[0].size(), 0.0f);                                //@mix
        for (size_t j = 0; j <= i; ++j)                                 //@mix
            for (size_t d = 0; d < mixed.size(); ++d)                   //@mix
                mixed[d] += weights[j] * v[j][d];                       //@mix
        TRACE_MIX(i, mixed);
        out.push_back(mixed);
    }
    return out;
}
