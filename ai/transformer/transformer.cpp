// One Transformer block, the unit that a language model repeats many times:
//
//   x = x + multiHeadAttention(layerNorm(x))     // tokens exchange information
//   x = x + feedForward(layerNorm(x))            // each token thinks on its own
//
// Vaswani et al., 2017 - https://arxiv.org/abs/1706.03762
// The order (normalise first) follows GPT-2.
//
// Compiled to WebAssembly; the TRACE lines only report progress to the page.

#include <string>
#include "../attention/attention.cpp"
#include "trace_transformer.h"

// Give every row mean 0 and variance 1, so numbers stay in a healthy range.
Matrix layerNorm(Matrix x) {
    for (Vector& row : x) {
        float mean = 0, variance = 0;  //@norm1  //@norm2
        for (float v : row) mean += v / row.size();  //@norm1  //@norm2
        for (float v : row) variance += (v - mean) * (v - mean) / row.size();  //@norm1  //@norm2
        for (float& v : row) v = (v - mean) / std::sqrt(variance + 1e-5f);  //@norm1  //@norm2
    }
    return x;
}

// "Residual connection": keep the input and only add a change to it.
Matrix add(Matrix a, const Matrix& b) {
    for (size_t i = 0; i < a.size(); ++i)
        for (size_t d = 0; d < a[i].size(); ++d)
            a[i][d] += b[i][d];  //@add1  //@add2
    return a;
}

// One head sees only a slice of the vector and has its own three matrices.
Matrix oneHead(const Matrix& x, const Matrix& wq, const Matrix& wk, const Matrix& wv, Matrix& weights) {
    Matrix k, v, out;
    for (const Vector& token : x) {
        k.push_back(times(token, wk));
        v.push_back(times(token, wv));
    }
    for (size_t i = 0; i < x.size(); ++i) {
        Vector q = times(x[i], wq), scores;  //@head
        for (size_t j = 0; j <= i; ++j)
            scores.push_back(dot(q, k[j]) / std::sqrt((float)q.size()));  //@head
        weights.push_back(softmax(scores));  //@head
        Vector mixed(v[0].size(), 0.0f);
        for (size_t j = 0; j <= i; ++j)
            for (size_t d = 0; d < mixed.size(); ++d) mixed[d] += weights[i][j] * v[j][d];
        out.push_back(mixed);
    }
    return out;
}

// Several heads in parallel, each free to look at something different.
Matrix multiHeadAttention(const Matrix& x, int heads, std::mt19937& rng) {
    int dim = static_cast<int>(x[0].size()), size = dim / heads;
    Matrix joined(x.size());
    for (int h = 0; h < heads; ++h) {
        Matrix wq = randomMatrix(dim, size, 0.25f, rng);
        Matrix wk = randomMatrix(dim, size, 0.25f, rng);
        Matrix wv = randomMatrix(dim, size, 0.25f, rng);
        Matrix weights;
        Matrix out = oneHead(x, wq, wk, wv, weights);
        TRACE_HEAD(h, weights);
        for (size_t i = 0; i < x.size(); ++i)
            joined[i].insert(joined[i].end(), out[i].begin(), out[i].end());  //@join
    }
    Matrix mix = randomMatrix(dim, dim, 0.25f, rng);
    for (Vector& row : joined) row = times(row, mix);  //@join
    return joined;
}

float gelu(float x) {   // a soft version of "keep positive, drop negative"
    return 0.5f * x * (1.0f + std::erf(x / std::sqrt(2.0f)));
}

// The same small two-layer network is applied to every token separately.
Matrix feedForward(const Matrix& x, std::mt19937& rng) {
    int dim = static_cast<int>(x[0].size()), wide = 4 * dim;
    Matrix up = randomMatrix(dim, wide, 0.25f, rng);  //@ffn
    Matrix down = randomMatrix(wide, dim, 0.12f, rng);  //@ffn
    Matrix out;
    for (const Vector& token : x) {
        Vector hidden = times(token, up);  //@ffn
        for (float& v : hidden) v = gelu(v);  //@ffn
        out.push_back(times(hidden, down));  //@ffn
    }
    return out;
}

Matrix block(Matrix x, int layer, std::mt19937& rng) {
    Matrix normed = layerNorm(x);
    TRACE_STAGE("norm1", layer, normed);
    Matrix attended = multiHeadAttention(normed, 4, rng);
    TRACE_STAGE("join", layer, attended);
    x = add(x, attended);
    TRACE_STAGE("add1", layer, x);
    normed = layerNorm(x);
    TRACE_STAGE("norm2", layer, normed);
    Matrix thought = feedForward(normed, rng);
    TRACE_STAGE("ffn", layer, thought);
    x = add(x, thought);
    TRACE_STAGE("add2", layer, x);
    return x;
}

// A model is the same block stacked again and again.
Matrix transformer(Matrix x, int layers, std::mt19937& rng) {
    TRACE_STAGE("input", 0, x);
    for (int layer = 0; layer < layers; ++layer)  //@input  //@output
        x = block(x, layer, rng);  //@input  //@output
    x = layerNorm(x);
    TRACE_STAGE("output", layers, x);
    return x;
}

// How many numbers have to be learned? (GPT-2 style, with biases.)
double countParameters(double vocab, double context, double dim, double layers) {
    double embeddings = vocab * dim + context * dim;  //@embeddings
    double attention  = 4 * dim * dim + 4 * dim;  //@attention
    double feedForward = 8 * dim * dim + 5 * dim;  //@feedforward
    double norms      = 4 * dim;  //@norms
    double total = embeddings + layers * (attention + feedForward + norms) + 2 * dim;  //@total
    TRACE_COUNT(embeddings, layers * attention, layers * feedForward, layers * norms + 2 * dim, total);
    return total;
}
