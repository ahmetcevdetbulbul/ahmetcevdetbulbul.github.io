// The functions the web page calls.
#include <emscripten/emscripten.h>
#include <map>
#include <sstream>
#include "../tokenizer/tokenizer.cpp"
#include "embedding.cpp"

static const int DIM = 16;
static Tokenizer tokenizer;
static Embedding tokenEmbedding;
static std::string reply;

static std::vector<std::string> linesOf(const std::string& text) {
    std::vector<std::string> out;
    std::istringstream in(text);
    for (std::string line; std::getline(in, line);) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (!line.empty()) out.push_back(line);
    }
    return out;
}

extern "C" {

// Same tokenizer as part 1, then one vector per token.
EMSCRIPTEN_KEEPALIVE
void em_prepare(const char* tokenizerText, const char* wordText) {
    trace::on = false;
    tokenizer = Tokenizer();
    train(tokenizer, tokenizerText, 1500);
    Sentences text;
    for (const std::string& source : {std::string(tokenizerText), std::string(wordText)})
        for (const std::string& line : linesOf(source)) text.push_back(encode(tokenizer, line));
    trace::watching = false;
    tokenEmbedding = train(text, static_cast<int>(tokenizer.vocab.size()), DIM, 12);
    trace::on = true;
}

EMSCRIPTEN_KEEPALIVE
const char* em_lookup(const char* message) {
    trace::on = false;
    std::vector<int> ids = encode(tokenizer, message);
    trace::on = true;
    trace::events.clear();
    trace::names = tokenizer.vocab;
    std::vector<std::string> tokens;
    std::string list = "[";
    for (size_t i = 0; i < ids.size(); ++i) {
        tokens.push_back(tokenizer.vocab[ids[i]]);
        list += (i ? "," : "") + std::to_string(ids[i]);
    }
    trace::emit("ids", ",\"tokens\":" + trace::list(tokens) + ",\"ids\":" + list + "]" +
                           trace::num("size", tokenEmbedding.size) + trace::num("dim", tokenEmbedding.dim));
    lookup(tokenEmbedding, ids);
    trace::emit("done", trace::num("count", ids.size()) + trace::num("dim", DIM));
    reply = "{\"events\":[" + trace::events + "]}";
    return reply.c_str();
}

// Word vectors for the map: `shownText` is a space separated list of words.
EMSCRIPTEN_KEEPALIVE
const char* em_train_words(const char* wordText, const char* shownText) {
    std::map<std::string, int> ids;
    trace::names.clear();
    Sentences text;
    for (const std::string& line : linesOf(wordText)) {
        std::istringstream in(line);
        std::vector<int> sentence;
        for (std::string w; in >> w;) {
            auto found = ids.insert({w, static_cast<int>(ids.size())});
            if (found.second) trace::names.push_back(w);
            sentence.push_back(found.first->second);
        }
        text.push_back(sentence);
    }
    trace::tracked.clear();
    std::vector<std::string> shown;
    std::istringstream in(shownText);
    for (std::string w; in >> w;)
        if (ids.count(w)) {
            trace::tracked.push_back(ids[w]);
            shown.push_back(w);
        }
    trace::events.clear();
    trace::on = true;
    trace::watching = true;
    train(text, static_cast<int>(ids.size()), DIM, 40);
    trace::watching = false;
    reply = "{\"events\":[" + trace::events + "],\"words\":" + trace::list(shown) +
            ",\"vocab\":" + std::to_string(ids.size()) + "}";
    return reply.c_str();
}

}
