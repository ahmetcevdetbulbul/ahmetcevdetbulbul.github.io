// Records what tokenizer.cpp is doing, as JSON events so the web page
// can animate each step. Lines marked //@name in tokenizer.cpp are highlighted
// for the event of that name.
#pragma once
#include <algorithm>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

namespace trace {

inline std::string events;
inline bool on = true;

inline std::string str(const std::string& s) {
    std::string out = "\"";
    for (unsigned char c : s) {
        if (c == '"' || c == '\\') { out += '\\'; out += c; }
        else if (c < 0x20) { char b[8]; std::snprintf(b, sizeof b, "\\u%04x", c); out += b; }
        else out += c;
    }
    return out + "\"";
}

template <class List>
std::string list(const List& items) {
    std::string out = "[";
    for (const auto& s : items) out += (out.size() > 1 ? "," : "") + str(s);
    return out + "]";
}

inline void emit(const char* kind, const std::string& fields) {
    if (!on) return;
    events += events.empty() ? "" : ",";
    events += "{\"k\":\"" + std::string(kind) + "\"" + fields + "}";
}

inline std::string num(const char* key, long long v) {
    return ",\"" + std::string(key) + "\":" + std::to_string(v);
}

template <class Words, class Pairs, class Best>
void best(int step, const Pairs& pairs, const Best& chosen, int count, const Words& words) {
    if (!on) return;
    std::vector<std::pair<int, Best>> top;
    for (const auto& [pair, n] : pairs) top.push_back({n, pair});
    std::stable_sort(top.begin(), top.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
    std::string t = "[";
    for (size_t i = 0; i < top.size() && i < 5; ++i)
        t += std::string(i ? "," : "") + "[" + str(top[i].second.first) + "," +
             str(top[i].second.second) + "," + std::to_string(top[i].first) + "]";
    std::string examples = "[";
    int shown = 0;
    for (const auto& [symbols, n] : words) {
        for (size_t i = 0; i + 1 < symbols.size(); ++i) {
            if (symbols[i] == chosen.first && symbols[i + 1] == chosen.second) {
                examples += std::string(shown ? "," : "") + list(symbols);
                ++shown;
                break;
            }
        }
        if (shown == 4) break;
    }
    emit("best", num("step", step) + ",\"a\":" + str(chosen.first) + ",\"b\":" + str(chosen.second) +
                       num("count", count) + ",\"top\":" + t + "]" + ",\"examples\":" + examples + "]");
}

}  // namespace trace

#define TRACE_START(tok, words) \
    trace::emit("start", trace::num("vocab", (tok).vocab.size()) + trace::num("words", words))
#define TRACE_BEST(step, pairs, chosen, count, words) \
    trace::best(step, pairs, chosen, count, words)
#define TRACE_MERGED(step, tok) \
    trace::emit("merged", trace::num("step", step) + trace::num("id", (tok).vocab.size() - 1) + \
                ",\"token\":" + trace::str((tok).vocab.back()))
#define TRACE_WORDS(words) trace::emit("words", ",\"words\":" + trace::list(words))
#define TRACE_CHARS(w, symbols) \
    trace::emit("chars", trace::num("w", w) + ",\"s\":" + trace::list(symbols))
#define TRACE_PICK(w, symbols, at, rank, tok) \
    trace::emit("pick", trace::num("w", w) + ",\"s\":" + trace::list(symbols) + \
                trace::num("at", at) + trace::num("rank", rank))
#define TRACE_APPLY(w, symbols, at) \
    trace::emit("apply", trace::num("w", w) + ",\"s\":" + trace::list(symbols) + trace::num("at", at))
#define TRACE_ID(w, token, id) \
    trace::emit("id", trace::num("w", w) + ",\"token\":" + trace::str(token) + trace::num("id", id))
#define TRACE_DONE(result) trace::emit("done", trace::num("count", (result).size()))
