// A tiny model with one attention head, trained to finish sentences such as
// "the cat in the garden says ___". The answer depends on a word far to the
// left, so the model has to learn where to look.
#include <map>
#include <sstream>
#include <string>

static const int D = 16, MAXLEN = 12;

struct Toy {
    Head head;
    Matrix words, positions, output;    // embeddings and the answer layer
};

struct Forward {
    Matrix x, k, v;
    Vector q, weights, h, probability;
};

// Read the sentence and guess the word that follows its last token.
Forward forward(const Toy& m, const std::vector<int>& ids) {
    Forward f;
    for (size_t i = 0; i < ids.size(); ++i) {
        Vector token = m.words[ids[i]];
        for (int d = 0; d < D; ++d) token[d] += m.positions[i][d];
        f.x.push_back(token);
        f.k.push_back(times(token, m.head.wk));
        f.v.push_back(times(token, m.head.wv));
    }
    f.q = times(f.x.back(), m.head.wq);        // only the last token asks here  //@train
    Vector scores;
    for (const Vector& key : f.k) scores.push_back(dot(f.q, key) / 4.0f);  //@train
    f.weights = softmax(scores);  //@train
    f.h = f.x.back();                          // residual: keep yourself ...
    for (size_t j = 0; j < ids.size(); ++j)    // ... and add what you attended to
        for (int d = 0; d < D; ++d) f.h[d] += f.weights[j] * f.v[j][d];
    Vector logits;
    for (const Vector& word : m.output) logits.push_back(dot(word, f.h));
    f.probability = softmax(logits);
    return f;
}

// Backpropagation: move every number a little so the right answer gets likelier.
void learn(Toy& m, const std::vector<int>& ids, int answer, float rate) {
    Forward f = forward(m, ids);  //@train
    const int n = static_cast<int>(ids.size());
    Vector dh(D, 0.0f);
    for (size_t w = 0; w < m.output.size(); ++w) {
        float error = f.probability[w] - (static_cast<int>(w) == answer ? 1.0f : 0.0f);
        for (int d = 0; d < D; ++d) {
            dh[d] += error * m.output[w][d];
            m.output[w][d] -= rate * error * f.h[d];
        }
    }
    Vector dweight(n);
    float mean = 0;
    for (int j = 0; j < n; ++j) { dweight[j] = dot(f.v[j], dh); mean += f.weights[j] * dweight[j]; }

    Vector dq(D, 0.0f);
    Matrix dk = zeros(n, D), dv = zeros(n, D), dx = zeros(n, D);
    for (int j = 0; j < n; ++j) {
        float dscore = f.weights[j] * (dweight[j] - mean) / 4.0f;
        for (int d = 0; d < D; ++d) {
            dq[d] += dscore * f.k[j][d];
            dk[j][d] = dscore * f.q[d];
            dv[j][d] = f.weights[j] * dh[d];
        }
    }
    for (int i = 0; i < D; ++i) {
        for (int j = 0; j < n; ++j) {
            dx[j][i] = dot(m.head.wk[i], dk[j]) + dot(m.head.wv[i], dv[j]);
        }
        dx[n - 1][i] += dot(m.head.wq[i], dq) + dh[i];
    }
    for (int i = 0; i < D; ++i)
        for (int o = 0; o < D; ++o) {
            float gq = f.x[n - 1][i] * dq[o], gk = 0, gv = 0;
            for (int j = 0; j < n; ++j) { gk += f.x[j][i] * dk[j][o]; gv += f.x[j][i] * dv[j][o]; }
            m.head.wq[i][o] -= rate * gq;  //@train
            m.head.wk[i][o] -= rate * gk;  //@train
            m.head.wv[i][o] -= rate * gv;  //@train
        }
    for (int j = 0; j < n; ++j)
        for (int d = 0; d < D; ++d) {
            m.words[ids[j]][d] -= rate * dx[j][d];
            m.positions[j][d] -= rate * dx[j][d];
        }
}
