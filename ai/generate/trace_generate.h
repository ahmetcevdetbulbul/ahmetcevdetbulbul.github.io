// Turns what generate.cpp does into JSON events for the web page.
#pragma once
#include <numeric>
#include "../position/trace_position.h"

namespace trace {

inline const std::vector<std::string>* names = nullptr;   // token id -> text

// the eight largest values with their tokens: [["▁süt",0.71],...]
inline std::string top(const std::vector<float>& v) {
    std::vector<int> order(v.size());
    std::iota(order.begin(), order.end(), 0);
    std::partial_sort(order.begin(), order.begin() + 8, order.end(), [&](int a, int b) { return v[a] > v[b]; });
    std::string out = "[";
    for (int i = 0; i < 8; ++i)
        out += std::string(i ? "," : "") + "[" + str((*names)[order[i]]) + "," + real(v[order[i]]) + "]";
    return out + "]";
}

inline std::vector<std::string> spell(const std::vector<int>& ids) {
    std::vector<std::string> out;
    for (int id : ids) out.push_back((*names)[id]);
    return out;
}

}  // namespace trace

#define TRACE_FORWARD(step, ids) \
    if (trace::on) trace::emit("forward", trace::num("step", step) + ",\"context\":" + trace::list(trace::spell(ids)))
#define TRACE_LOGITS(step, v) \
    if (trace::on) trace::emit("logits", trace::num("step", step) + ",\"top\":" + trace::top(v))
#define TRACE_SOFTMAX(step, v) \
    if (trace::on) trace::emit("softmax", trace::num("step", step) + ",\"top\":" + trace::top(v))
#define TRACE_TOPK(step, v) \
    if (trace::on) trace::emit("topk", trace::num("step", step) + ",\"top\":" + trace::top(v))
#define TRACE_PICK_TOKEN(step, id, r, p)                                                    \
    if (trace::on) trace::emit("pick", trace::num("step", step) + ",\"token\":" +           \
        trace::str((*trace::names)[id]) + ",\"r\":" + trace::real(r) + ",\"p\":" + trace::real(p[id]))
