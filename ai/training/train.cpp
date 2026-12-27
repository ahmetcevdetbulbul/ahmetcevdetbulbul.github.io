// Training a tiny GPT from random numbers: guess, measure the mistake, send it
// back through the network, nudge every weight, repeat.
//
// Backpropagation: Rumelhart, Hinton, Williams, 1986
// Adam optimiser:  Kingma, Ba, 2014 - https://arxiv.org/abs/1412.6980

#include <string>
#include "autograd.cpp"

static const int D = 24, CONTEXT = 12;

struct Model {
    T words, positions, wq, wk, wv, wo, up, down;
    std::vector<T> all() const { return {words, positions, wq, wk, wv, wo, up, down}; }
};

Model create(int vocabulary, std::mt19937& rng) {
    std::normal_distribution<float> small(0.0f, 0.1f);
    auto random = [&](int r, int c) {
        T t = make(r, c);
        for (float& x : t->value) x = small(rng);       // training starts from noise
        t->m.assign(r * c, 0.0f);
        t->v.assign(r * c, 0.0f);
        return t;
    };
    return {random(vocabulary, D), random(CONTEXT, D), random(D, D), random(D, D),
            random(D, D), random(D, D), random(D, 4 * D), random(4 * D, D)};
}

// one Transformer block, the same as in part 5
T forward(const Model& m, const std::vector<int>& ids) {
    std::vector<int> places(ids.size());
    for (size_t i = 0; i < ids.size(); ++i) places[i] = i;
    T x = add(lookup(m.words, ids), lookup(m.positions, places));             //@forward
    T n = normalise(x);                                                       //@forward
    T mixed = attention(matmul(n, m.wq), matmul(n, m.wk), matmul(n, m.wv));   //@forward
    x = add(x, matmul(mixed, m.wo));                                          //@forward
    x = add(x, matmul(gelu(matmul(normalise(x), m.up)), m.down));             //@forward
    return matmul(normalise(x), m.words, true);   // a score for every word   //@forward
}

// Adam: gradient descent that remembers which way it has been going.
void update(Model& m, float rate, int time) {
    for (T p : m.all()) {
        for (size_t i = 0; i < p->value.size(); ++i) {                        //@update
            p->m[i] = 0.9f * p->m[i] + 0.1f * p->grad[i];                     //@update
            p->v[i] = 0.99f * p->v[i] + 0.01f * p->grad[i] * p->grad[i];      //@update
            float direction = p->m[i] / (1 - std::pow(0.9f, time));           //@update
            float size = std::sqrt(p->v[i] / (1 - std::pow(0.99f, time)));    //@update
            p->value[i] -= rate * direction / (size + 1e-8f);                 //@update
            p->grad[i] = 0.0f;                                                //@update
        }
    }
}

// One training step on a few sentences. Returns the loss before the update.
float trainStep(Model& m, const std::vector<std::vector<int>>& batch, float rate, int time) {
    float loss = 0;
    for (const std::vector<int>& s : batch) {                                 //@train
        std::vector<int> input(s.begin(), s.end() - 1), target(s.begin() + 1, s.end());  //@train
        loss += crossEntropy(forward(m, input), target) / batch.size();       //@train
        backward();                            // gradients add up over the batch  //@train
    }
    update(m, rate, time);                                                    //@train
    return loss;
}
