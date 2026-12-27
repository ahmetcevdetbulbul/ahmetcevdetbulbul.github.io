// The smallest possible "deep learning framework": every operation remembers
// how to send the error back to its inputs. PyTorch does the same, at scale.

#include <algorithm>
#include <cmath>
#include <functional>
#include <memory>
#include <random>
#include <vector>

struct Tensor {
    int rows, cols;
    std::vector<float> value, grad;    // grad: how the loss changes if value changes
    std::vector<float> m, v;           // memory of the optimiser (parameters only)
    Tensor(int r, int c) : rows(r), cols(c), value(r * c), grad(r * c) {}
    float* row(int i) { return &value[i * cols]; }
    float* drow(int i) { return &grad[i * cols]; }
};
using T = std::shared_ptr<Tensor>;

static std::vector<std::function<void()>> tape;   // what to undo, in order

T make(int rows, int cols) { return std::make_shared<Tensor>(rows, cols); }

// Backpropagation: run the recorded operations from last to first.
void backward() {
    for (auto step = tape.rbegin(); step != tape.rend(); ++step) (*step)();   //@backward
    tape.clear();                                                             //@backward
}

T add(T a, T b) {
    T out = make(a->rows, a->cols);
    for (size_t i = 0; i < out->value.size(); ++i) out->value[i] = a->value[i] + b->value[i];
    tape.push_back([=] {
        for (size_t i = 0; i < out->value.size(); ++i) { a->grad[i] += out->grad[i]; b->grad[i] += out->grad[i]; }
    });
    return out;
}

// out = a * b, or a * transpose(b)
T matmul(T a, T b, bool transposed = false) {
    int inner = a->cols, width = transposed ? b->rows : b->cols;
    T out = make(a->rows, width);
    auto at = [=](int k, int j) { return transposed ? j * b->cols + k : k * b->cols + j; };
    for (int i = 0; i < a->rows; ++i)
        for (int k = 0; k < inner; ++k)
            for (int j = 0; j < width; ++j) out->row(i)[j] += a->row(i)[k] * b->value[at(k, j)];
    tape.push_back([=] {
        for (int i = 0; i < a->rows; ++i)
            for (int k = 0; k < inner; ++k)
                for (int j = 0; j < width; ++j) {
                    a->drow(i)[k] += out->drow(i)[j] * b->value[at(k, j)];    // chain rule
                    b->grad[at(k, j)] += out->drow(i)[j] * a->row(i)[k];
                }
    });
    return out;
}

// picks rows of an embedding table: one row per token id
T lookup(T table, const std::vector<int>& ids) {
    T out = make(ids.size(), table->cols);
    for (size_t i = 0; i < ids.size(); ++i) std::copy_n(table->row(ids[i]), table->cols, out->row(i));
    tape.push_back([=] {
        for (size_t i = 0; i < ids.size(); ++i)
            for (int d = 0; d < table->cols; ++d) table->drow(ids[i])[d] += out->drow(i)[d];
    });
    return out;
}

T gelu(T x) {
    T out = make(x->rows, x->cols);
    for (size_t i = 0; i < x->value.size(); ++i)
        out->value[i] = 0.5f * x->value[i] * (1.0f + std::erf(x->value[i] / std::sqrt(2.0f)));
    tape.push_back([=] {
        for (size_t i = 0; i < x->value.size(); ++i) {
            float v = x->value[i];
            float slope = 0.5f * (1.0f + std::erf(v / std::sqrt(2.0f))) + v * std::exp(-0.5f * v * v) / std::sqrt(6.2831853f);
            x->grad[i] += out->grad[i] * slope;
        }
    });
    return out;
}

// layer normalisation, row by row
T normalise(T x) {
    int n = x->cols;
    T out = make(x->rows, n);
    std::vector<float> deviation(x->rows);
    for (int i = 0; i < x->rows; ++i) {
        float mean = 0, variance = 0;
        for (int d = 0; d < n; ++d) mean += x->row(i)[d] / n;
        for (int d = 0; d < n; ++d) variance += (x->row(i)[d] - mean) * (x->row(i)[d] - mean) / n;
        deviation[i] = std::sqrt(variance + 1e-5f);
        for (int d = 0; d < n; ++d) out->row(i)[d] = (x->row(i)[d] - mean) / deviation[i];
    }
    tape.push_back([=] {
        for (int i = 0; i < x->rows; ++i) {
            float mean = 0, along = 0;
            for (int d = 0; d < n; ++d) { mean += out->drow(i)[d] / n; along += out->drow(i)[d] * out->row(i)[d] / n; }
            for (int d = 0; d < n; ++d)
                x->drow(i)[d] += (out->drow(i)[d] - mean - out->row(i)[d] * along) / deviation[i];
        }
    });
    return out;
}

// softmax of one row, in place
void softmaxRow(float* x, int n) {
    float top = *std::max_element(x, x + n), total = 0;
    for (int i = 0; i < n; ++i) total += x[i] = std::exp(x[i] - top);
    for (int i = 0; i < n; ++i) x[i] /= total;
}

// causal self-attention: each token mixes the values of itself and the past
T attention(T q, T k, T v) {
    int n = q->rows, d = q->cols;
    float scale = 1.0f / std::sqrt(static_cast<float>(d));
    T out = make(n, d), w = make(n, n);
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j <= i; ++j)
            for (int c = 0; c < d; ++c) w->row(i)[j] += q->row(i)[c] * k->row(j)[c] * scale;
        softmaxRow(w->row(i), i + 1);
        for (int j = 0; j <= i; ++j)
            for (int c = 0; c < d; ++c) out->row(i)[c] += w->row(i)[j] * v->row(j)[c];
    }
    tape.push_back([=] {
        for (int i = 0; i < n; ++i) {
            std::vector<float> dw(i + 1, 0.0f);
            float mean = 0;
            for (int j = 0; j <= i; ++j) {
                for (int c = 0; c < d; ++c) {
                    dw[j] += out->drow(i)[c] * v->row(j)[c];
                    v->drow(j)[c] += out->drow(i)[c] * w->row(i)[j];
                }
                mean += w->row(i)[j] * dw[j];
            }
            for (int j = 0; j <= i; ++j) {
                float dscore = w->row(i)[j] * (dw[j] - mean) * scale;
                for (int c = 0; c < d; ++c) { q->drow(i)[c] += dscore * k->row(j)[c]; k->drow(j)[c] += dscore * q->row(i)[c]; }
            }
        }
    });
    return out;
}

// The loss: -log(probability given to the right word), averaged over positions.
float crossEntropy(T logits, const std::vector<int>& targets, std::vector<float>* right = nullptr) {
    int n = logits->rows, words = logits->cols;
    T p = make(n, words);
    p->value = logits->value;
    float loss = 0;                                                           //@loss
    for (int i = 0; i < n; ++i) {                                             //@loss
        softmaxRow(p->row(i), words);                                         //@loss
        loss += -std::log(p->row(i)[targets[i]] + 1e-9f) / n;                 //@loss
        if (right) right->push_back(p->row(i)[targets[i]]);
    }
    tape.push_back([=] {                       // its gradient: probability - truth
        for (int i = 0; i < n; ++i)
            for (int w = 0; w < words; ++w)
                logits->drow(i)[w] += (p->row(i)[w] - (w == targets[i] ? 1.0f : 0.0f)) / n;
    });
    return loss;
}
