// The functions the web page calls.
#include <emscripten/emscripten.h>
#include "transformer.cpp"

static std::string reply;

extern "C" {

// The user's token vectors through `layers` blocks with random weights.
EMSCRIPTEN_KEEPALIVE
const char* tr_run(const float* values, int count, int dim, int layers) {
    std::mt19937 rng(17);
    Matrix x;
    for (int i = 0; i < count; ++i) x.emplace_back(values + i * dim, values + (i + 1) * dim);
    trace::events.clear();
    transformer(x, layers, rng);
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

EMSCRIPTEN_KEEPALIVE
const char* tr_count(double vocab, double context, double dim, double layers) {
    trace::events.clear();
    countParameters(vocab, context, dim, layers);
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

}
