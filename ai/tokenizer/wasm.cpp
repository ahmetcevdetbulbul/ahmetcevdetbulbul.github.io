// The two functions the web page calls.
#include <emscripten/emscripten.h>
#include "tokenizer.cpp"

static Tokenizer tokenizer;
static std::string reply;

extern "C" {

EMSCRIPTEN_KEEPALIVE
const char* tk_train(const char* corpus, int merges) {
    tokenizer = Tokenizer();
    trace::events.clear();
    train(tokenizer, corpus, merges);
    reply = "{\"events\":[" + trace::events + "],\"vocab\":" + trace::list(tokenizer.vocab) + "}";
    return reply.c_str();
}

EMSCRIPTEN_KEEPALIVE
const char* tk_encode(const char* text) {
    trace::events.clear();
    std::vector<int> result = encode(tokenizer, text);
    std::string out = "[";
    std::string tokens = "[";
    for (size_t i = 0; i < result.size(); ++i) {
        out += (i ? "," : "") + std::to_string(result[i]);
        tokens += (i ? "," : "") + trace::str(tokenizer.vocab[result[i]]);
    }
    reply = "{\"events\":[" + trace::events + "],\"ids\":" + out + "],\"tokens\":" + tokens + "]}";
    return reply.c_str();
}

}
