// The functions the web page calls. `values` holds the token vectors of the
// message (count x dim numbers), taken from the embedding table of part 2.
#include <emscripten/emscripten.h>
#include "position.cpp"

static std::string reply;

static Matrix matrix(const float* values, int count, int dim) {
    Matrix x;
    for (int i = 0; i < count; ++i) x.emplace_back(values + i * dim, values + (i + 1) * dim);
    return x;
}

extern "C" {

EMSCRIPTEN_KEEPALIVE
const char* pos_add(const float* values, int count, int dim) {
    trace::events.clear();
    Matrix x = matrix(values, count, dim);
    addPositions(x);
    comparePositions(16, dim);
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

EMSCRIPTEN_KEEPALIVE
const char* pos_rope(const float* values, int count, int dim) {
    trace::events.clear();
    ropeAll(matrix(values, count, dim));
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

}
