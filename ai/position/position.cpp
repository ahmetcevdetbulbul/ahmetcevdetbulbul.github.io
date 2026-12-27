// Position information. Attention by itself does not know the order of words,
// so the position of every token has to be put into its vector.
//   sinusoidal encoding: Vaswani et al., 2017 - https://arxiv.org/abs/1706.03762
//   rotary (RoPE):       Su et al., 2021      - https://arxiv.org/abs/2104.09864
//
// Compiled to WebAssembly; the TRACE lines only report progress to the page.

#include <cmath>
#include <vector>
#include "trace_position.h"

using Vector = std::vector<float>;
using Matrix = std::vector<Vector>;   // one row per token

// Pair number i of the vector turns at its own speed: fast first, very slow last.
float frequency(int i, int dim) {
    return 1.0f / std::pow(10000.0f, 2.0f * i / dim);                   //@wave
}

// The "position vector": sines and cosines of the position at those speeds.
Vector sinusoid(int position, int dim) {
    Vector p(dim);
    for (int i = 0; i < dim / 2; ++i) {                                 //@wave
        float angle = position * frequency(i, dim);                     //@wave
        p[2 * i] = std::sin(angle);                                     //@wave
        p[2 * i + 1] = std::cos(angle);                                 //@wave
    }
    return p;
}

// The original Transformer simply adds it to the token vector.
void addPositions(Matrix& x) {
    for (int position = 0; position < static_cast<int>(x.size()); ++position) {
        int dim = static_cast<int>(x[position].size());
        Vector p = sinusoid(position, dim);
        TRACE_WAVE(position, p);
        Vector before = x[position];
        for (int d = 0; d < dim; ++d)                                   //@add
            x[position][d] += p[d];                                     //@add
        TRACE_ADD(position, before, p, x[position]);
    }
}

// RoPE adds nothing: it rotates every pair of numbers by position x speed.
Vector rotate(const Vector& v, int position) {
    Vector out(v.size());
    int dim = static_cast<int>(v.size());
    for (int i = 0; i < dim / 2; ++i) {                                 //@rotate
        float angle = position * frequency(i, dim);                     //@rotate
        float x = v[2 * i], y = v[2 * i + 1];                           //@rotate
        out[2 * i] = x * std::cos(angle) - y * std::sin(angle);         //@rotate
        out[2 * i + 1] = x * std::sin(angle) + y * std::cos(angle);     //@rotate
    }
    return out;
}

float dot(const Vector& a, const Vector& b) {
    float sum = 0;
    for (size_t i = 0; i < a.size(); ++i) sum += a[i] * b[i];
    return sum;
}

// How similar are the position vectors of two positions?
void comparePositions(int count, int dim) {
    Matrix table;
    for (int a = 0; a < count; ++a)
        for (int b = 0; b < count; ++b) {
            if (b == 0) table.push_back(Vector());
            table[a].push_back(dot(sinusoid(a, dim), sinusoid(b, dim)) / (dim / 2));  //@similar
        }
    TRACE_SIMILAR(table);
}

// Why rotate? The score of two rotated vectors depends only on their distance.
// Here the same token stands at two places of a sentence.
void compareShifted(const Vector& a) {
    for (int start : {0, 3, 10, 40}) {
        float near = dot(rotate(a, start), rotate(a, start + 1));       //@shift
        float far = dot(rotate(a, start), rotate(a, start + 6));        //@shift
        TRACE_SHIFT(start, near, far);
    }
}

void ropeAll(const Matrix& x) {
    for (int position = 0; position < static_cast<int>(x.size()); ++position) {
        Vector turned = rotate(x[position], position);
        TRACE_ROTATE(position, x[position], turned);
    }
    if (!x.empty()) compareShifted(x[0]);
}
