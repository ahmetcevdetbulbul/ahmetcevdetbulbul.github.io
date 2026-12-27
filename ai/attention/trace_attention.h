// Turns what attention.cpp does into JSON events for the web page.
#pragma once
#include "../position/trace_position.h"

#define TRACE_PROJECT(q, k, v) \
    trace::emit("project", ",\"q\":" + trace::table(q) + ",\"keys\":" + trace::table(k) + ",\"v\":" + trace::table(v))
#define TRACE_SCORE(i, scores) trace::emit("score", trace::num("i", i) + ",\"s\":" + trace::floats(scores))
#define TRACE_SOFTMAX(i, weights) trace::emit("softmax", trace::num("i", i) + ",\"w\":" + trace::floats(weights))
#define TRACE_MIX(i, out) trace::emit("mix", trace::num("i", i) + ",\"out\":" + trace::floats(out))
