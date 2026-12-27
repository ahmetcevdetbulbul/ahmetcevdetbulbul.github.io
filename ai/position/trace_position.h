// Turns what position.cpp does into JSON events for the web page.
#pragma once
#include <cstdio>
#include <string>
#include <vector>
#include "../tokenizer/trace.h"

namespace trace {

inline std::string real(float x) {
    char b[24];
    std::snprintf(b, sizeof b, "%.4f", x);
    return b;
}

template <class V>
std::string floats(const V& v) {
    std::string out = "[";
    for (float x : v) out += (out.size() > 1 ? "," : "") + real(x);
    return out + "]";
}

template <class M>
std::string table(const M& m) {
    std::string out = "[";
    for (const auto& row : m) out += (out.size() > 1 ? "," : "") + floats(row);
    return out + "]";
}

}  // namespace trace

#define TRACE_WAVE(position, p) \
    trace::emit("wave", trace::num("pos", position) + ",\"p\":" + trace::floats(p))
#define TRACE_ADD(position, before, p, after)                                      \
    trace::emit("add", trace::num("pos", position) + ",\"x\":" + trace::floats(before) + \
                ",\"p\":" + trace::floats(p) + ",\"sum\":" + trace::floats(after))
#define TRACE_SIMILAR(m) trace::emit("similar", ",\"table\":" + trace::table(m))
#define TRACE_ROTATE(position, before, after)                                          \
    trace::emit("rotate", trace::num("pos", position) + ",\"x\":" + trace::floats(before) + \
                ",\"y\":" + trace::floats(after))
#define TRACE_SHIFT(start, near, far)                                                \
    trace::emit("shift", trace::num("start", start) + ",\"near\":" + trace::real(near) + \
                ",\"far\":" + trace::real(far))
