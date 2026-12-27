// BPE (Byte Pair Encoding) tokenizer, the method used by GPT-style models.
// Sennrich et al., 2016 - https://arxiv.org/abs/1508.07909
//
// This file is compiled to WebAssembly and runs in your browser. The TRACE
// lines only report what the program is doing so the page can animate it.

#include <algorithm>
#include <map>
#include <string>
#include <utility>
#include <vector>
#include "trace.h"

using Symbols = std::vector<std::string>;
using Pair = std::pair<std::string, std::string>;

const std::string SPACE = "\u2581";   // "▁" marks the start of a word

struct Tokenizer {
    std::vector<std::string> vocab;   // id -> token
    std::map<std::string, int> ids;   // token -> id
    std::map<Pair, int> ranks;        // merge -> order in which it was learned

    int add(const std::string& token) {
        if (ids.count(token)) return ids[token];
        ids[token] = static_cast<int>(vocab.size());
        vocab.push_back(token);
        return ids[token];
    }
};

// every letter gets an id, even if the training text never used it
const std::string ALPHABET =
    "abcçdefgğhıijklmnoöpqrsştuüvwxyzABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ"
    "0123456789.,;:!?\"'()-+*/=%&#@";

// Turkish letters take two bytes in UTF-8, so we split by character, not byte.
Symbols characters(const std::string& text) {
    Symbols out;
    for (size_t i = 0; i < text.size();) {
        unsigned char c = text[i];
        size_t n = c < 0x80 ? 1 : c < 0xE0 ? 2 : c < 0xF0 ? 3 : 4;
        out.push_back(text.substr(i, n));
        i += n;
    }
    return out;
}

bool isBreak(const std::string& c) {
    static const std::string punctuation = ".,;:!?\"'()[]{}<>-+*/=%&#@0123456789";
    return c.size() == 1 && punctuation.find(c) != std::string::npos;
}

// Step 1: cut the text into words. Punctuation and digits stand alone.
std::vector<std::string> preTokenize(const std::string& text) {
    std::vector<std::string> words;
    std::string word;
    for (const std::string& c : characters(text)) {
        bool space = c == " " || c == "\n" || c == "\t" || c == "\r";
        if (space || isBreak(c)) {
            if (!word.empty()) words.push_back(word);  //@words
            word.clear();
            if (isBreak(c)) words.push_back(c);
        } else {
            if (word.empty()) word = SPACE;  //@words
            word += c;
        }
    }
    if (!word.empty()) words.push_back(word);  //@words
    return words;
}

// Glue every adjacent (a, b) into the single symbol "ab".
void merge(Symbols& word, const Pair& p) {
    for (size_t i = 0; i + 1 < word.size(); ++i) {
        if (word[i] == p.first && word[i + 1] == p.second) {
            word[i] += word[i + 1];  //@apply
            word.erase(word.begin() + i + 1);  //@apply
        }
    }
}

// TRAINING: learn which pairs of symbols occur together most often.
void train(Tokenizer& tok, const std::string& corpus, int merges) {
    std::map<std::string, int> frequency;              // word -> how often
    for (const std::string& w : preTokenize(corpus)) frequency[w]++;

    std::vector<std::pair<Symbols, int>> words;        // words as characters
    tok.add("<unk>");
    tok.add(SPACE);
    for (const std::string& c : characters(ALPHABET)) tok.add(c);
    for (const auto& [word, count] : frequency) {  //@start
        words.push_back({characters(word), count});  //@start
        for (const std::string& c : words.back().first) tok.add(c);
    }
    TRACE_START(tok, words.size());

    for (int step = 0; step < merges; ++step) {
        std::map<Pair, int> pairs;                     // count every neighbour pair  //@best
        for (const auto& [symbols, count] : words)
            for (size_t i = 0; i + 1 < symbols.size(); ++i)
                pairs[{symbols[i], symbols[i + 1]}] += count;  //@best

        Pair best;                                     // pick the most frequent one
        int bestCount = 1;
        for (const auto& [pair, count] : pairs)
            if (count > bestCount) { best = pair; bestCount = count; }  //@best
        if (bestCount < 2) break;                      // nothing repeats any more
        TRACE_BEST(step, pairs, best, bestCount, words);

        tok.ranks[best] = step;                        // remember the rule  //@merged
        tok.add(best.first + best.second);             // new vocabulary entry  //@merged
        for (auto& word : words) merge(word.first, best);  //@merged
        TRACE_MERGED(step, tok);
    }
}

// ENCODING: apply the learned merges, oldest first, to new text.
std::vector<int> encode(const Tokenizer& tok, const std::string& text) {
    std::vector<int> result;
    std::vector<std::string> words = preTokenize(text);  //@words
    TRACE_WORDS(words);

    for (size_t w = 0; w < words.size(); ++w) {
        Symbols symbols = characters(words[w]);  //@chars
        TRACE_CHARS(w, symbols);

        while (symbols.size() > 1) {
            int bestRank = -1;
            size_t at = 0;
            for (size_t i = 0; i + 1 < symbols.size(); ++i) {
                auto rule = tok.ranks.find({symbols[i], symbols[i + 1]});  //@pick
                if (rule != tok.ranks.end() && (bestRank < 0 || rule->second < bestRank)) {
                    bestRank = rule->second;  //@pick
                    at = i;  //@pick
                }
            }
            if (bestRank < 0) break;                   // no rule applies
            TRACE_PICK(w, symbols, at, bestRank, tok);
            merge(symbols, {symbols[at], symbols[at + 1]});  //@apply
            TRACE_APPLY(w, symbols, at);
        }

        for (const std::string& s : symbols) {
            auto found = tok.ids.find(s);  //@id
            result.push_back(found == tok.ids.end() ? 0 : found->second);  //@id
            TRACE_ID(w, s, result.back());
        }
    }
    TRACE_DONE(result);
    return result;  //@done
}
