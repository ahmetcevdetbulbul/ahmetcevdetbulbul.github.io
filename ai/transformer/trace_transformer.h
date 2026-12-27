// Turns what transformer.cpp does into JSON events for the web page.
#pragma once
#include "../position/trace_position.h"

namespace trace {
inline std::string big(double v) {
    char b[32];
    std::snprintf(b, sizeof b, "%.0f", v);
    return b;
}
}

#define TRACE_STAGE(kind, layer, x) \
    trace::emit(kind, trace::num("layer", layer) + ",\"x\":" + trace::table(x))
#define TRACE_HEAD(h, weights) \
    trace::emit("head", trace::num("head", h) + ",\"w\":" + trace::table(weights))
#define TRACE_COUNT(e, a, f, n, t)                                                        \
    trace::emit("count", ",\"parts\":[" + trace::big(e) + "," + trace::big(a) + "," +       \
                             trace::big(f) + "," + trace::big(n) + "],\"total\":" + trace::big(t))
