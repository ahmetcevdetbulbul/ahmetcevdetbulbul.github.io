// Turns what embedding.cpp does into JSON events for the web page.
#pragma once
#include <algorithm>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>
#include "../tokenizer/trace.h"

namespace trace {

inline std::vector<std::string> names;   // id -> text, for readable events
inline bool watching = false;            // record training events?
inline std::vector<int> tracked;         // ids drawn on the map

inline std::string real(float x) {
    char b[24];
    std::snprintf(b, sizeof b, "%.4f", x);
    return b;
}

inline std::string row(const float* v, int n) {
    std::string out = "[";
    for (int i = 0; i < n; ++i) out += (i ? "," : "") + real(v[i]);
    return out + "]";
}

// a few chosen epochs are kept, enough to animate the map
inline bool shown(int epoch) {
    for (int e : {0, 1, 2, 3, 4, 6, 8, 11, 15, 20, 26, 33, 40})
        if (e == epoch) return true;
    return false;
}

// how many individual training pairs to report in this epoch
inline int watch(int epoch) { return watching && (epoch == 1 || epoch == 4 || epoch == 15) ? 2 : 0; }

template <class E>
void pair(E& e, int word, int neighbour, float before, float after) {
    emit("pair", ",\"word\":" + str(names[word]) + ",\"other\":" + str(names[neighbour]) +
                     ",\"before\":" + real(before) + ",\"after\":" + real(after) +
                     ",\"v\":" + row(e.row(word), e.dim));
}

template <class E>
void snapshot(E& e, int epoch) {
    if (!watching || !shown(epoch)) return;
    std::string rows = "[";
    for (size_t i = 0; i < tracked.size(); ++i) rows += (i ? "," : "") + row(e.row(tracked[i]), e.dim);
    emit("epoch", num("epoch", epoch) + ",\"rows\":" + rows + "]");
}

}  // namespace trace

#define TRACE_PAIR(e, word, neighbour, before) \
    trace::pair(e, word, neighbour, before, sigmoid(dot((e).row(word), (e).contextRow(neighbour), (e).dim)))
#define TRACE_SNAPSHOT(e, epoch) trace::snapshot(e, epoch)
#define TRACE_WATCH(epoch) trace::watch(epoch)
#define TRACE_ROW(e, id, vector)                                                               \
    do {                                                                                       \
        std::vector<std::pair<float, int>> best;                                               \
        for (int other = 1; other < (e).size; ++other)                                         \
            if (other != (id)) best.push_back({cosine(e, id, other), other});                  \
        std::partial_sort(best.begin(), best.begin() + 3, best.end(),                          \
                          [](const auto& a, const auto& b) { return a.first > b.first; });     \
        std::string near = "[";                                                                \
        for (int k = 0; k < 3; ++k)                                                            \
            near += std::string(k ? "," : "") + "[" + trace::str(trace::names[best[k].second]) + \
                    "," + trace::real(best[k].first) + "]";                                    \
        trace::emit("row", trace::num("id", id) + ",\"token\":" + trace::str(trace::names[id]) + \
                               ",\"v\":" + trace::row((vector).data(), (e).dim) +              \
                               ",\"near\":" + near + "]");                                     \
    } while (0)
